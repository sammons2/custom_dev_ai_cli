import { Agent } from '@mastra/core/agent';
import type { AppConfig } from '../config/types.js';
import type { MastraTool } from '../tools/types.js';

export class AgentFactory {
  constructor(
    private config: AppConfig,
    private tools: MastraTool[],
    private context: string
  ) {}

  create(): Agent {
    const instructions = this.buildInstructions();
    return new Agent({
      name: this.config.appName,
      instructions,
      model: this.config.llm,
      tools: this.convertToMastraTools(this.tools)
    });
  }

  private buildInstructions(): string {
    const baseInstructions = 'You are a developer assistant.';

    if (!this.context) {
      return baseInstructions;
    }

    return `${baseInstructions}\n\nContext:\n${this.context}`;
  }

  private convertToMastraTools(tools: MastraTool[]): Record<string, MastraTool> {
    // Convert to Mastra's tool format (object with tool IDs as keys)
    return Object.fromEntries(
      tools.map(t => [t.id, t])
    );
  }
}
