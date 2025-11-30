import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileTool } from './read-file.js';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { ToolExecutionContext } from '@mastra/core/tools';
import { RuntimeContext } from '@mastra/core/runtime-context';
import type { z } from 'zod';

// Suppress console.log during tests
vi.spyOn(console, 'log').mockImplementation(() => {});

// Input type matching read-file tool
type ReadFileInput = { filePaths: string[] };
type ReadFileSchema = z.ZodObject<{ filePaths: z.ZodArray<z.ZodString> }>;

// Helper to create execution context with required runtimeContext
const createContext = (context: ReadFileInput): ToolExecutionContext<ReadFileSchema> => ({
  context,
  runtimeContext: new RuntimeContext(),
});

describe('readFileTool', () => {
  const testDir = join(process.cwd(), '__test_fixtures__');
  const testFile = join(testDir, 'test.txt');
  const testContent = 'Hello, World!\nLine 2\nLine 3';

  beforeEach(async () => {
    vi.clearAllMocks();
    // Create test directory and file
    await mkdir(testDir, { recursive: true });
    await writeFile(testFile, testContent);
  });

  afterEach(async () => {
    // Clean up test files
    await rm(testDir, { recursive: true, force: true });
  });

  describe('metadata', () => {
    it('has correct id', () => {
      expect(readFileTool.id).toBe('read-file');
    });

    it('has a description', () => {
      expect(readFileTool.description).toContain('Read');
    });
  });

  describe('execute', () => {
    it('reads a text file successfully', async () => {
      const result = await readFileTool.execute(
        createContext({ filePaths: ['__test_fixtures__/test.txt'] })
      );

      expect(result.files).toHaveLength(1);
      expect(result.files[0].success).toBe(true);
      expect(result.files[0].content).toBe(testContent);
      expect(result.files[0].encoding).toBe('utf8');
    });

    it('reads multiple files', async () => {
      const testFile2 = join(testDir, 'test2.txt');
      await writeFile(testFile2, 'Second file');

      const result = await readFileTool.execute(
        createContext({
          filePaths: ['__test_fixtures__/test.txt', '__test_fixtures__/test2.txt'],
        })
      );

      expect(result.files).toHaveLength(2);
      expect(result.files[0].success).toBe(true);
      expect(result.files[1].success).toBe(true);
      expect(result.files[1].content).toBe('Second file');
    });

    it('handles non-existent file', async () => {
      const result = await readFileTool.execute(
        createContext({ filePaths: ['__test_fixtures__/nonexistent.txt'] })
      );

      expect(result.files).toHaveLength(1);
      expect(result.files[0].success).toBe(false);
      expect(result.files[0].error).toBeDefined();
    });

    it('rejects paths outside CWD', async () => {
      const result = await readFileTool.execute(
        createContext({ filePaths: ['../../../etc/passwd'] })
      );

      expect(result.files).toHaveLength(1);
      expect(result.files[0].success).toBe(false);
      expect(result.files[0].error).toContain('within current working directory');
    });

    it('rejects absolute paths outside CWD', async () => {
      const result = await readFileTool.execute(createContext({ filePaths: ['/etc/passwd'] }));

      expect(result.files).toHaveLength(1);
      expect(result.files[0].success).toBe(false);
      expect(result.files[0].error).toContain('within current working directory');
    });

    it('counts tokens for text files', async () => {
      const result = await readFileTool.execute(
        createContext({ filePaths: ['__test_fixtures__/test.txt'] })
      );

      expect(result.files[0].tokenCount).toBeGreaterThan(0);
    });

    it('marks large files as tooLarge', async () => {
      // Create a large file (>8000 tokens)
      const largeContent = 'word '.repeat(20000);
      const largeFile = join(testDir, 'large.txt');
      await writeFile(largeFile, largeContent);

      const result = await readFileTool.execute(
        createContext({ filePaths: ['__test_fixtures__/large.txt'] })
      );

      expect(result.files[0].success).toBe(true);
      expect(result.files[0].tooLarge).toBe(true);
      expect(result.files[0].content).toContain('too large');
    });

    it('reads binary files as base64', async () => {
      // Create a "binary" file with .png extension
      const binaryFile = join(testDir, 'test.png');
      const binaryContent = Buffer.from([0x89, 0x50, 0x4e, 0x47]); // PNG header
      await writeFile(binaryFile, binaryContent);

      const result = await readFileTool.execute(
        createContext({ filePaths: ['__test_fixtures__/test.png'] })
      );

      expect(result.files[0].success).toBe(true);
      expect(result.files[0].encoding).toBe('base64');
      // Verify base64 decodes back to original
      const decoded = Buffer.from(result.files[0].content, 'base64');
      expect(decoded).toEqual(binaryContent);
    });

    it('logs the files being read', async () => {
      await readFileTool.execute(createContext({ filePaths: ['__test_fixtures__/test.txt'] }));

      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Reading file'));
    });

    it('handles mixed success and failure', async () => {
      const result = await readFileTool.execute(
        createContext({
          filePaths: ['__test_fixtures__/test.txt', '__test_fixtures__/nonexistent.txt'],
        })
      );

      expect(result.files).toHaveLength(2);
      expect(result.files[0].success).toBe(true);
      expect(result.files[1].success).toBe(false);
    });
  });
});
