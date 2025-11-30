import { describe, it, expect, vi } from 'vitest';
import { AgentFactory } from './agent-factory.js';
import type { AppConfig } from '../config/types.js';
import type { MastraTool } from '../tools/types.js';
import { Memory } from '@mastra/memory';
import { LibSQLStore } from '@mastra/libsql';

// Mock Mastra Agent as a class
vi.mock('@mastra/core/agent', () => ({
  Agent: class MockAgent {
    name: string;
    instructions: string;
    model: unknown;
    tools: unknown;
    memory: unknown;
    constructor(config: {
      name: string;
      instructions: string;
      model: unknown;
      tools: unknown;
      memory?: unknown;
    }) {
      this.name = config.name;
      this.instructions = config.instructions;
      this.model = config.model;
      this.tools = config.tools;
      this.memory = config.memory;
    }
  },
}));

describe('AgentFactory', () => {
  const mockConfig: AppConfig = {
    appName: 'test-agent',
    configDir: '/test/config',
    llm: {
      id: 'openai/gpt-4',
      url: 'https://api.openai.com',
      apiKey: 'test-key',
    },
  };

  const mockTools: MastraTool[] = [
    {
      id: 'read-file',
      description: 'Read files from disk',
      inputSchema: {},
      outputSchema: {},
      execute: vi.fn(),
    } as unknown as MastraTool,
    {
      id: 'bash',
      description: 'Execute shell commands',
      inputSchema: {},
      outputSchema: {},
      execute: vi.fn(),
    } as unknown as MastraTool,
  ];

  describe('create', () => {
    it('creates an agent with the correct name', () => {
      const factory = new AgentFactory(mockConfig, mockTools, '');
      const agent = factory.create();

      expect(agent.name).toBe('test-agent');
    });

    it('creates an agent with the correct model', () => {
      const factory = new AgentFactory(mockConfig, mockTools, '');
      const agent = factory.create();

      expect(agent.model).toBe(mockConfig.llm);
    });

    it('includes tool descriptions in instructions', () => {
      const factory = new AgentFactory(mockConfig, mockTools, '');
      const agent = factory.create();

      expect(agent.instructions).toContain('read-file: Read files from disk');
      expect(agent.instructions).toContain('bash: Execute shell commands');
    });

    it('includes critical rules in instructions', () => {
      const factory = new AgentFactory(mockConfig, mockTools, '');
      const agent = factory.create();

      expect(agent.instructions).toContain('ALWAYS use the read-file tool');
      expect(agent.instructions).toContain('NEVER guess or make up file contents');
      expect(agent.instructions).toContain('ALWAYS use the bash tool');
    });

    it('appends project context when provided', () => {
      const context = 'This is a TypeScript project using React.';
      const factory = new AgentFactory(mockConfig, mockTools, context);
      const agent = factory.create();

      expect(agent.instructions).toContain('## Project Context');
      expect(agent.instructions).toContain(context);
    });

    it('does not include project context section when context is empty', () => {
      const factory = new AgentFactory(mockConfig, mockTools, '');
      const agent = factory.create();

      expect(agent.instructions).not.toContain('## Project Context');
    });

    it('converts tools to object format with IDs as keys', () => {
      const factory = new AgentFactory(mockConfig, mockTools, '');
      const agent = factory.create();

      expect(agent.tools).toHaveProperty('read-file');
      expect(agent.tools).toHaveProperty('bash');
    });

    it('passes memory to agent when provided', () => {
      const memory = new Memory({
        storage: new LibSQLStore({ url: ':memory:' }),
      });
      const factory = new AgentFactory(mockConfig, mockTools, '', memory);
      const agent = factory.create() as { memory?: Memory };

      expect(agent.memory).toBe(memory);
    });
  });
});
