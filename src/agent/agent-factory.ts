import { Agent } from '@mastra/core/agent';
import type { Memory } from '@mastra/memory';
import type { AppConfig } from '../config/types.js';
import type { MastraTool } from '../tools/types.js';

export class AgentFactory {
  constructor(
    private config: AppConfig,
    private tools: MastraTool[],
    private context: string,
    private memory?: Memory
  ) {}

  create(): Agent {
    const instructions = this.buildInstructions();
    return new Agent({
      name: this.config.appName,
      instructions,
      model: this.config.llm,
      tools: this.convertToMastraTools(this.tools),
      memory: this.memory
    });
  }

  private buildInstructions(): string {
    // Generate tool list for instructions
    const toolList = this.tools
      .map(t => `- ${t.id}: ${t.description}`)
      .join('\n');

    const baseInstructions = `You are a developer assistant with access to tools. You MUST use these tools to complete tasks - do NOT make up or hallucinate file contents, command outputs, or other information.

## Available Tools
${toolList}

## Critical Rules
1. ALWAYS use the read-file tool to read file contents. NEVER guess or make up file contents.
2. ALWAYS use the bash tool to run commands. NEVER fabricate command output.
3. ALWAYS use the write-file tool to create or modify files.
4. If you need information about files, directories, or the system - USE A TOOL to get it.
5. If a tool call fails, report the error honestly. Do not pretend it succeeded.

## Workflow
1. Analyze what the user is asking for
2. Determine which tools you need to use
3. Call the tools to gather information or perform actions
4. Report results based ONLY on actual tool outputs`;

    if (!this.context) {
      return baseInstructions;
    }

    return `${baseInstructions}\n\n## Project Context\n${this.context}`;
  }

  private convertToMastraTools(tools: MastraTool[]): Record<string, MastraTool> {
    // Convert to Mastra's tool format (object with tool IDs as keys)
    return Object.fromEntries(
      tools.map(t => [t.id, t])
    );
  }
}
