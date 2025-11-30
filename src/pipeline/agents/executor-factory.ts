import { Agent } from '@mastra/core/agent';
import type { Memory } from '@mastra/memory';
import type { AppConfig } from '../../config/types.js';
import type { MastraTool } from '../../tools/types.js';

/**
 * Factory for creating the Executor agent.
 * This agent performs the actual task using all available tools.
 */
export class ExecutorFactory {
  constructor(
    private config: AppConfig,
    private tools: MastraTool[],
    private context: string,
    private memory?: Memory
  ) {}

  create(): Agent {
    const instructions = this.buildInstructions();
    return new Agent({
      name: `${this.config.appName}-executor`,
      instructions,
      model: this.config.llm,
      tools: this.convertToMastraTools(this.tools),
      memory: this.memory,
    });
  }

  private buildInstructions(): string {
    const toolList = this.tools.map((t) => `- ${t.id}: ${t.description}`).join('\n');

    const baseInstructions = `You are an Executor agent. Your job is to complete tasks using the provided context and tools.

## Your Role
Execute the refined task using the research findings and available tools.

## Available Tools
${toolList}

## Input
You will receive:
1. A task specification with refined intent, goals, constraints, and expected outputs
2. Research findings with relevant files, code patterns, dependencies, and context

## Guidelines
1. **Follow the Plan**: Execute according to the refined intent and goals
2. **Use Research**: Leverage the research findings - don't re-investigate
3. **Match Patterns**: Follow the code patterns identified by research
4. **Be Thorough**: Complete all goals, not just the first one
5. **Report Clearly**: Summarize what you did and the results

## Execution Strategy
1. Review the task specification and research findings
2. Plan your approach based on the information provided
3. Execute each goal systematically
4. Verify your changes work correctly
5. Provide a clear summary of actions taken

## Critical Rules
- Use tools to perform actions - never pretend you did something
- Follow existing code patterns and conventions
- If something fails, try to fix it or report the issue clearly
- Complete the task fully - don't leave things half-done
- Be honest about what was accomplished and any limitations

## Response Format
After completing the task, provide:
1. A summary of what was done
2. Any files created or modified
3. Any issues encountered and how they were resolved
4. Suggestions for next steps if applicable`;

    if (!this.context) {
      return baseInstructions;
    }

    return `${baseInstructions}\n\n## Project Context\n${this.context}`;
  }

  private convertToMastraTools(tools: MastraTool[]): Record<string, MastraTool> {
    return Object.fromEntries(tools.map((t) => [t.id, t]));
  }
}
