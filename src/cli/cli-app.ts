import type { Agent } from '@mastra/core/agent';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { AppConfig } from '../config/types.js';
import type { Message } from '../session/types.js';
import type { ToolLike } from '../tools/types.js';
import { AgentFactory } from '../agent/agent-factory.js';
import { SessionRepository } from '../session/session-repository.js';

export class CLIApp {
  private agent: Agent | null = null;
  private conversationHistory: Message[] = [];
  private availableTools: ToolLike[];

  constructor(
    private config: AppConfig,
    private agentFactory: AgentFactory,
    private sessionRepo: SessionRepository,
    private reader: ReadlineInterface,
    tools: ToolLike[]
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

      case 'clear':
        this.conversationHistory = [];
        console.log('Conversation history cleared');
        break;

      case 'tools':
        this.listTools();
        break;

      case 'list':
        await this.listSessions();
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
    console.log('  /save <name>       Save current conversation');
    console.log('  /load <name>       Load a saved conversation');
    console.log('  /list              List saved sessions');
    console.log('  /clear             Clear current conversation');
    console.log('  /tools             List available tools');
    console.log('  /exit, /quit       Exit the program\n');
  }

  private async handleMessage(input: string): Promise<void> {
    this.conversationHistory.push({
      role: 'user',
      content: input,
      timestamp: new Date()
    });

    try {
      // Generate response using Mastra agent
      const response = await this.agent!.generate(input);

      // Extract text from response
      const responseText = typeof response === 'string' ? response : response.text || JSON.stringify(response);

      this.conversationHistory.push({
        role: 'assistant',
        content: responseText,
        timestamp: new Date()
      });

      console.log(`\n${responseText}\n`);
    } catch (error) {
      console.error(`\nError: ${error instanceof Error ? error.message : 'Unknown error'}\n`);
    }
  }

  private async saveSession(name: string): Promise<void> {
    try {
      await this.sessionRepo.save({
        name,
        history: this.conversationHistory,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      console.log(`Session saved: ${name}`);
    } catch (error) {
      console.error(`Failed to save session: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async loadSession(name: string): Promise<void> {
    try {
      const session = await this.sessionRepo.load(name);
      if (session) {
        this.conversationHistory = session.history;
        console.log(`Loaded session: ${name} (${session.history.length} messages)`);
      } else {
        console.log(`Session not found: ${name}`);
      }
    } catch (error) {
      console.error(`Failed to load session: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async listSessions(): Promise<void> {
    try {
      const sessions = await this.sessionRepo.list();
      if (sessions.length === 0) {
        console.log('No saved sessions');
      } else {
        console.log('\nSaved sessions:');
        sessions.forEach((name, index) => {
          console.log(`  ${index + 1}. ${name}`);
        });
        console.log();
      }
    } catch (error) {
      console.error(`Failed to list sessions: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
    await this.sessionRepo.close();
    this.reader.close();
  }
}
