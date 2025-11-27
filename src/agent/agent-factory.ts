import { Agent } from '@mastra/core/agent';
import type { AppConfig } from '../config/types.js';
import type { ToolLike } from '../tools/types.js';
import { OpenAICompatibleConfig } from '@mastra/core/llm';

export class AgentFactory {
  constructor(
    private config: AppConfig,
    private tools: ToolLike[],
    private context: string
  ) {}

  create(): Agent {
    const instructions = this.buildInstructions();
    return new Agent({
      name: this.config.appName,
      instructions,
      model: this.config.llm,
      tools: this.convertToMastraTools(this.tools),
    });
  }

  private buildInstructions(): string {
    const baseInstructions = 'You are a developer assistant.';

    if (!this.context) {
      return baseInstructions;
    }

    return `${baseInstructions}\n\nContext:\n${this.context}`;
  }

  private convertToMastraTools(tools: ToolLike[]): Record<string, ToolLike> {
    // Convert to Mastra's tool format (object with tool IDs as keys)
    return Object.fromEntries(
      tools.map(t => [t.id, t])
    );
  }
}
