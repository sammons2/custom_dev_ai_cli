import type { Agent } from '@mastra/core/agent';
import type { Memory } from '@mastra/memory';
import type { MastraMessageV1 } from '@mastra/core/memory';
import type { AppConfig } from '../config/types.js';
import type { MastraTool } from '../tools/types.js';
import { PipelineStage, type PipelineState, type PipelineResult, type TaskSpec } from './types.js';
import { IntentRefinerFactory } from './agents/intent-refiner-factory.js';
import { ExecutorFactory } from './agents/executor-factory.js';
import { PipelineMessageFormatter } from './pipeline-message-formatter.js';

/**
 * Provider options type for thinking/reasoning configuration.
 * Matches the Mastra ProviderOptions interface for openai and anthropic.
 */
interface ThinkingProviderOptions {
  openai?: {
    reasoningEffort?: 'low' | 'medium' | 'high';
    [key: string]: unknown;
  };
  anthropic?: {
    thinking?: {
      type: 'enabled';
      budgetTokens: number;
    };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/**
 * Orchestrates the multi-agent pipeline.
 * Coordinates Intent Refiner -> Executor flow.
 */
export class PipelineOrchestrator {
  private intentRefiner: Agent;
  private executor: Agent;
  private formatter: PipelineMessageFormatter;
  private memory?: Memory;
  private config: AppConfig;

  private readonly MAX_STAGE_RETRIES = 2;
  private readonly MAX_MODEL_RETRIES = 3;
  private readonly RESOURCE_ID = 'pipeline';

  constructor(config: AppConfig, tools: MastraTool[], context: string, memory?: Memory) {
    this.config = config;
    this.memory = memory;
    // Create specialized agents
    this.intentRefiner = new IntentRefinerFactory(config, context, memory).create();
    this.executor = new ExecutorFactory(config, tools, context, memory).create();
    this.formatter = new PipelineMessageFormatter();
  }

  /**
   * Log debug output if DEBUG mode is enabled
   */
  private debugLog(stage: string, message: string): void {
    if (this.config.debug) {
      console.log(`\n[DEBUG:${stage}] ${message}`);
    }
  }

  /**
   * Build provider options for thinking/reasoning configuration
   */
  private buildProviderOptions(): ThinkingProviderOptions | undefined {
    if (!this.config.thinking) {
      return undefined;
    }

    const options: ThinkingProviderOptions = {};

    // OpenAI reasoning effort (for o1/o3 models)
    if (this.config.thinking.reasoningEffort) {
      options.openai = {
        reasoningEffort: this.config.thinking.reasoningEffort,
      };
    }

    // Anthropic thinking budget (for Claude models)
    if (this.config.thinking.thinkingBudget) {
      options.anthropic = {
        thinking: {
          type: 'enabled',
          budgetTokens: this.config.thinking.thinkingBudget,
        },
      };
    }

    return Object.keys(options).length > 0 ? options : undefined;
  }

  /**
   * Execute the full pipeline for a user input
   */
  async execute(userInput: string, threadId: string): Promise<PipelineResult> {
    const state: PipelineState = {
      id: crypto.randomUUID(),
      userInput,
      currentStage: PipelineStage.INTENT_REFINER,
      messages: [],
      retryCount: 0,
      maxRetries: this.MAX_STAGE_RETRIES,
      startTime: new Date(),
    };

    try {
      // Get conversation history to inject into prompts
      const history = await this.getConversationHistory(threadId);

      // Stage 1: Intent Refiner
      const taskSpec = await this.runIntentRefiner(state, threadId, history);

      // Stage 2: Executor
      const response = await this.runExecutor(state, taskSpec, threadId, history);

      // Save user input and final response to shared history thread
      await this.saveToHistory(threadId, userInput, response);

      return {
        success: true,
        response,
        state,
      };
    } catch (error) {
      return {
        success: false,
        response: '',
        state,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get conversation history from the shared thread
   */
  private async getConversationHistory(threadId: string): Promise<string> {
    if (!this.memory) {
      return '';
    }

    try {
      const result = await this.memory.query({
        threadId,
        resourceId: this.RESOURCE_ID,
      });

      if (!result.messages || result.messages.length === 0) {
        return '';
      }

      // Format messages as conversation history
      const historyLines: string[] = [];
      for (const msg of result.messages) {
        if (msg.role === 'user' && typeof msg.content === 'string') {
          historyLines.push(`User: ${msg.content}`);
        } else if (msg.role === 'assistant' && typeof msg.content === 'string') {
          historyLines.push(`Assistant: ${msg.content}`);
        }
      }

      return historyLines.join('\n\n');
    } catch {
      // If thread doesn't exist yet, return empty history
      return '';
    }
  }

  /**
   * Save user input and assistant response to the shared history thread
   */
  private async saveToHistory(
    threadId: string,
    userInput: string,
    assistantResponse: string
  ): Promise<void> {
    if (!this.memory) {
      return;
    }

    const now = new Date();
    const messages: MastraMessageV1[] = [
      {
        id: crypto.randomUUID(),
        content: userInput,
        role: 'user',
        createdAt: now,
        threadId,
        resourceId: this.RESOURCE_ID,
        type: 'text',
      },
      {
        id: crypto.randomUUID(),
        content: assistantResponse,
        role: 'assistant',
        createdAt: new Date(now.getTime() + 1), // Ensure ordering
        threadId,
        resourceId: this.RESOURCE_ID,
        type: 'text',
      },
    ];

    try {
      await this.memory.saveMessages({ messages });
    } catch (error) {
      // Log but don't fail the pipeline if history save fails
      console.warn('Failed to save conversation history:', error);
    }
  }

  /**
   * Run the Intent Refiner stage
   */
  private async runIntentRefiner(
    state: PipelineState,
    threadId: string,
    history: string
  ): Promise<TaskSpec> {
    state.currentStage = PipelineStage.INTENT_REFINER;

    const prompt = this.formatter.formatIntentRefinerPrompt(state.userInput, history);

    this.debugLog('INTENT_REFINER', 'Starting intent refinement...');

    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= state.maxRetries; attempt++) {
      try {
        const response = await this.intentRefiner.generate(prompt, {
          threadId: `${threadId}-intent`,
          resourceId: 'pipeline',
          modelSettings: {
            maxRetries: this.MAX_MODEL_RETRIES,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          providerOptions: this.buildProviderOptions() as any,
        });

        this.debugLog('INTENT_REFINER', `Response:\n${response.text}`);

        const taskSpec = this.formatter.parseTaskSpec(response.text, state.userInput);

        this.debugLog('INTENT_REFINER', `Parsed TaskSpec: ${JSON.stringify(taskSpec, null, 2)}`);

        state.messages.push({
          stage: PipelineStage.INTENT_REFINER,
          timestamp: new Date(),
          content: response.text,
          structuredData: taskSpec,
        });

        return taskSpec;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        state.retryCount++;

        this.debugLog('INTENT_REFINER', `Error (attempt ${attempt + 1}): ${lastError.message}`);

        if (attempt < state.maxRetries) {
          state.messages.push({
            stage: PipelineStage.INTENT_REFINER,
            timestamp: new Date(),
            content: `Retry ${attempt + 1}: ${lastError.message}`,
            error: lastError.message,
          });
        }
      }
    }

    throw lastError || new Error('Intent Refiner failed after retries');
  }

  /**
   * Run the Executor stage
   */
  private async runExecutor(
    state: PipelineState,
    taskSpec: TaskSpec,
    threadId: string,
    history: string
  ): Promise<string> {
    state.currentStage = PipelineStage.EXECUTOR;

    const prompt = this.formatter.formatExecutorPrompt(taskSpec, history);

    this.debugLog('EXECUTOR', 'Starting execution...');

    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= state.maxRetries; attempt++) {
      try {
        const response = await this.executor.generate(prompt, {
          threadId: `${threadId}-execute`,
          resourceId: 'pipeline',
          modelSettings: {
            maxRetries: this.MAX_MODEL_RETRIES,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          providerOptions: this.buildProviderOptions() as any,
        });

        this.debugLog('EXECUTOR', `Response:\n${response.text}`);

        state.messages.push({
          stage: PipelineStage.EXECUTOR,
          timestamp: new Date(),
          content: response.text,
        });

        return response.text;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        state.retryCount++;

        this.debugLog('EXECUTOR', `Error (attempt ${attempt + 1}): ${lastError.message}`);

        if (attempt < state.maxRetries) {
          state.messages.push({
            stage: PipelineStage.EXECUTOR,
            timestamp: new Date(),
            content: `Retry ${attempt + 1}: ${lastError.message}`,
            error: lastError.message,
          });
        }
      }
    }

    throw lastError || new Error('Executor failed after retries');
  }
}
