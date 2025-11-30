import { OpenAICompatibleConfig } from '@mastra/core';

/**
 * Thinking/reasoning effort configuration for supported models.
 * - OpenAI o1/o3 models: use reasoningEffort ('low' | 'medium' | 'high')
 * - Anthropic Claude: use thinkingBudget (token count, min 1024)
 */
export interface ThinkingConfig {
  /** OpenAI reasoning effort level for o1/o3 models */
  reasoningEffort?: 'low' | 'medium' | 'high';
  /** Anthropic thinking budget in tokens (min 1024) */
  thinkingBudget?: number;
}

export interface AppConfig {
  appName: string;
  configDir: string;
  llm: OpenAICompatibleConfig;
  maxTokens?: number;
  /** Enable debug mode to show hidden agent output */
  debug?: boolean;
  /** Thinking/reasoning configuration for supported models */
  thinking?: ThinkingConfig;
}
