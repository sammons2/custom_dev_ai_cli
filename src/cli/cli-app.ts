import type { Agent } from '@mastra/core/agent';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { AppConfig } from '../config/types.js';
import type { MastraTool } from '../tools/types.js';
import { AgentFactory } from '../agent/agent-factory.js';

export class CLIApp {
  private agent: Agent | null = null;
  private availableTools: MastraTool[];

  constructor(
    private config: AppConfig,
    private agentFactory: AgentFactory,
    private reader: ReadlineInterface,
    tools: MastraTool[]
  ) {
    this.availableTools = tools;
  }

  async start(): Promise<void> {
    // Lazy agent creation
    this.agent = this.agentFactory.create();

    console.log(`Welcome to ${this.config.appName}!`);
    console.log('Type /help for available commands, /exit to quit\n');

    await this.runChatLoop();
  }

  private async runChatLoop(): Promise<void> {
    while (true) {
      const input = await this.reader.question('> ');

      if (!input.trim()) {
        continue;
      }

      if (input.startsWith('/')) {
        const shouldExit = await this.handleCommand(input);
        if (shouldExit) break;
      } else {
        await this.handleMessage(input);
      }
    }
  }

  private async handleCommand(cmd: string): Promise<boolean> {
    const [command, ...args] = cmd.slice(1).split(' ');

    switch (command) {
      case 'exit':
      case 'quit':
        console.log('Goodbye!');
        return true;

      case 'help':
        this.showHelp();
        break;

      case 'tools':
        this.listTools();
        break;

      default:
        console.log(`Unknown command: /${command}`);
        console.log('Type /help for available commands');
    }

    return false;
  }

  private showHelp(): void {
    console.log('\nAvailable commands:');
    console.log('  /help              Show this help message');
    console.log('  /tools             List available tools');
    console.log('  /exit, /quit       Exit the program\n');
  }

  private async handleMessage(input: string): Promise<void> {
    try {
      const response = await this.agent?.generate(input);
      console.log(`\n${response?.text}\n`);
    } catch (error) {
      console.error(`\nError: ${error instanceof Error ? error.message : 'Unknown error'}\n`);
    }
  }

  private listTools(): void {
    console.log('\nAvailable tools:');
    this.availableTools.forEach((tool, index) => {
      console.log(`  ${index + 1}. ${tool.id} - ${tool.description}`);
    });
    console.log();
  }

  async shutdown(): Promise<void> {
    this.reader.close();
  }
}
