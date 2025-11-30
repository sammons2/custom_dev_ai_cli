import { describe, it, expect, vi, beforeEach } from 'vitest';
import { bashTool } from './bash.js';
import type { ToolExecutionContext } from '@mastra/core/tools';
import { RuntimeContext } from '@mastra/core/runtime-context';
import type { z } from 'zod';

// Suppress console.log during tests
vi.spyOn(console, 'log').mockImplementation(() => {});

// Input type matching bash tool
type BashInput = { command: string; timeout?: number };
type BashSchema = z.ZodObject<{ command: z.ZodString; timeout: z.ZodOptional<z.ZodNumber> }>;

// Helper to create execution context with required runtimeContext
const createContext = (context: BashInput): ToolExecutionContext<BashSchema> => ({
  context,
  runtimeContext: new RuntimeContext(),
});

describe('bashTool', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('metadata', () => {
    it('has correct id', () => {
      expect(bashTool.id).toBe('bash');
    });

    it('has a description', () => {
      expect(bashTool.description).toContain('shell commands');
    });
  });

  describe('execute', () => {
    it('executes a simple command successfully', async () => {
      const result = await bashTool.execute(createContext({ command: 'echo "hello"' }));

      expect(result.success).toBe(true);
      expect(result.stdout.trim()).toBe('hello');
      expect(result.exitCode).toBe(0);
    });

    it('captures stderr', async () => {
      const result = await bashTool.execute(createContext({ command: 'echo "error" >&2' }));

      expect(result.success).toBe(true);
      expect(result.stderr.trim()).toBe('error');
    });

    it('handles command failure', async () => {
      const result = await bashTool.execute(createContext({ command: 'exit 1' }));

      expect(result.success).toBe(false);
      expect(result.exitCode).toBe(1);
    });

    it('handles non-existent command', async () => {
      const result = await bashTool.execute(
        createContext({ command: 'nonexistent_command_12345' })
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('respects timeout', async () => {
      const result = await bashTool.execute(
        createContext({
          command: 'sleep 10',
          timeout: 100, // 100ms timeout
        })
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      // Error message may vary by platform (TIMEOUT, SIGTERM, killed, etc.)
    }, 5000);

    it('uses default timeout when not specified', async () => {
      // Just verify it doesn't throw for a quick command
      const result = await bashTool.execute(createContext({ command: 'echo "test"' }));

      expect(result.success).toBe(true);
    });

    it('logs the command being executed', async () => {
      await bashTool.execute(createContext({ command: 'echo "test"' }));

      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Running command'));
    });

    it('returns stdout and stderr together', async () => {
      const result = await bashTool.execute(
        createContext({ command: 'echo "out" && echo "err" >&2' })
      );

      expect(result.stdout.trim()).toBe('out');
      expect(result.stderr.trim()).toBe('err');
    });

    it('runs in current working directory', async () => {
      const result = await bashTool.execute(createContext({ command: 'pwd' }));

      expect(result.success).toBe(true);
      expect(result.stdout.trim()).toBe(process.cwd());
    });
  });
});
