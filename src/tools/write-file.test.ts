import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { writeFileTool } from './write-file.js';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { ToolExecutionContext } from '@mastra/core/tools';
import { RuntimeContext } from '@mastra/core/runtime-context';
import type { z } from 'zod';

// Suppress console.log during tests
vi.spyOn(console, 'log').mockImplementation(() => {});

// Input type matching write-file tool
type WriteFileInput = { filePath: string; content: string; encoding?: 'utf8' | 'base64' };
type WriteFileSchema = z.ZodObject<{
  filePath: z.ZodString;
  content: z.ZodString;
  encoding: z.ZodOptional<z.ZodEnum<['utf8', 'base64']>>;
}>;

// Helper to create execution context with required runtimeContext
const createContext = (context: WriteFileInput): ToolExecutionContext<WriteFileSchema> => ({
  context,
  runtimeContext: new RuntimeContext(),
});

describe('writeFileTool', () => {
  const testDir = join(process.cwd(), '__test_write_fixtures__');

  beforeEach(async () => {
    vi.clearAllMocks();
    // Create test directory
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    // Clean up test files
    await rm(testDir, { recursive: true, force: true });
  });

  describe('metadata', () => {
    it('has correct id', () => {
      expect(writeFileTool.id).toBe('write-file');
    });

    it('has a description', () => {
      expect(writeFileTool.description).toContain('Write');
    });
  });

  describe('execute', () => {
    it('writes a text file successfully', async () => {
      const content = 'Hello, World!';
      const filePath = '__test_write_fixtures__/output.txt';

      const result = await writeFileTool.execute(createContext({ filePath, content }));

      expect(result.success).toBe(true);
      expect(result.path).toBe(filePath);

      // Verify file was written
      const written = await readFile(join(process.cwd(), filePath), 'utf-8');
      expect(written).toBe(content);
    });

    it('creates nested directories', async () => {
      const content = 'Nested content';
      const filePath = '__test_write_fixtures__/nested/deep/file.txt';

      const result = await writeFileTool.execute(createContext({ filePath, content }));

      expect(result.success).toBe(true);

      const written = await readFile(join(process.cwd(), filePath), 'utf-8');
      expect(written).toBe(content);
    });

    it('overwrites existing file', async () => {
      const filePath = '__test_write_fixtures__/overwrite.txt';
      const absolutePath = join(process.cwd(), filePath);

      // Write initial content
      await writeFileTool.execute(createContext({ filePath, content: 'Initial' }));

      // Overwrite
      const result = await writeFileTool.execute(createContext({ filePath, content: 'Updated' }));

      expect(result.success).toBe(true);
      const written = await readFile(absolutePath, 'utf-8');
      expect(written).toBe('Updated');
    });

    it('rejects paths outside CWD', async () => {
      const result = await writeFileTool.execute(
        createContext({
          filePath: '../../../tmp/evil.txt',
          content: 'malicious',
        })
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('within current working directory');
    });

    it('rejects absolute paths outside CWD', async () => {
      const result = await writeFileTool.execute(
        createContext({
          filePath: '/tmp/evil.txt',
          content: 'malicious',
        })
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('within current working directory');
    });

    it('writes binary content with base64 encoding', async () => {
      const binaryData = Buffer.from([0x89, 0x50, 0x4e, 0x47]); // PNG header
      const base64Content = binaryData.toString('base64');
      const filePath = '__test_write_fixtures__/binary.png';

      const result = await writeFileTool.execute(
        createContext({
          filePath,
          content: base64Content,
          encoding: 'base64',
        })
      );

      expect(result.success).toBe(true);

      const written = await readFile(join(process.cwd(), filePath));
      expect(written).toEqual(binaryData);
    });

    it('logs the file being written', async () => {
      await writeFileTool.execute(
        createContext({
          filePath: '__test_write_fixtures__/log.txt',
          content: 'test',
        })
      );

      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Writing to file'));
    });

    it('returns the path on success', async () => {
      const filePath = '__test_write_fixtures__/path.txt';

      const result = await writeFileTool.execute(createContext({ filePath, content: 'test' }));

      expect(result.path).toBe(filePath);
    });

    it('handles empty content', async () => {
      const filePath = '__test_write_fixtures__/empty.txt';

      const result = await writeFileTool.execute(createContext({ filePath, content: '' }));

      expect(result.success).toBe(true);
      const written = await readFile(join(process.cwd(), filePath), 'utf-8');
      expect(written).toBe('');
    });
  });
});
