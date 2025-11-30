import type { Agent } from '@mastra/core/agent';
import type { Memory } from '@mastra/memory';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { AppConfig } from '../config/types.js';
import type { MastraTool } from '../tools/types.js';
import { AgentFactory } from '../agent/agent-factory.js';

export class CLIApp {
  private agent: Agent | null = null;
  private availableTools: MastraTool[];
  private currentThreadId: string | null = null;
  private readonly resourceId = 'cli-user';

  constructor(
    private config: AppConfig,
    private agentFactory: AgentFactory,
    private memory: Memory,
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

      case 'save':
        if (!args[0]) {
          console.log('Usage: /save <session-name>');
        } else {
          await this.saveSession(args[0]);
        }
        break;

      case 'load':
        if (!args[0]) {
          console.log('Usage: /load <session-name>');
        } else {
          await this.loadSession(args[0]);
        }
        break;

      case 'list':
        await this.listSessions();
        break;

      case 'clear':
        this.clearSession();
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
    console.log('  /save <name>       Save current session');
    console.log('  /load <name>       Load a saved session');
    console.log('  /list              List saved sessions');
    console.log('  /clear             Clear current session');
    console.log('  /tools             List available tools');
    console.log('  /exit, /quit       Exit the program\n');
  }

  private async handleMessage(input: string): Promise<void> {
    try {
      const generateOptions: Parameters<NonNullable<typeof this.agent>['generate']>[1] = {
        threadId: this.currentThreadId ?? 'default',
        resourceId: this.resourceId,
      };

      // Add maxOutputTokens if configured
      if (this.config.maxTokens) {
        generateOptions.modelSettings = {
          maxOutputTokens: this.config.maxTokens,
        };
      }

      const response = await this.agent?.generate(input, generateOptions);
      console.log(`\n${response?.text}\n`);
    } catch (error) {
      console.error(`\nError: ${error instanceof Error ? error.message : 'Unknown error'}\n`);
    }
  }

  private async saveSession(name: string): Promise<void> {
    try {
      const thread = await this.memory.createThread({
        resourceId: this.resourceId,
        title: name,
      });
      this.currentThreadId = thread.id;
      console.log(`Session saved: ${name}`);
    } catch (error) {
      console.error(
        `Failed to save session: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private async loadSession(name: string): Promise<void> {
    try {
      const threads = await this.memory.getThreadsByResourceId({
        resourceId: this.resourceId,
      });
      const found = threads.find((t) => t.title === name);
      if (found) {
        this.currentThreadId = found.id;
        console.log(`Loaded session: ${name}`);
      } else {
        console.log(`Session not found: ${name}`);
      }
    } catch (error) {
      console.error(
        `Failed to load session: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private async listSessions(): Promise<void> {
    try {
      const threads = await this.memory.getThreadsByResourceId({
        resourceId: this.resourceId,
      });
      if (threads.length === 0) {
        console.log('No saved sessions');
      } else {
        console.log('\nSaved sessions:');
        threads.forEach((thread, index) => {
          console.log(`  ${index + 1}. ${thread.title || thread.id}`);
        });
        console.log();
      }
    } catch (error) {
      console.error(
        `Failed to list sessions: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private clearSession(): void {
    this.currentThreadId = null;
    console.log('Session cleared - starting fresh');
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
