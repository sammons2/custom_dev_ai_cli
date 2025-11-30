import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ContextLoader } from './context-loader.js';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppConfig } from '../config/types.js';

// Suppress console output during tests
vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('ContextLoader', () => {
  const testConfigDir = join(process.cwd(), '__test_context_config__');
  const contextDir = join(testConfigDir, 'context');

  const mockConfig: AppConfig = {
    appName: 'test-app',
    configDir: testConfigDir,
    llm: {
      id: 'test/model',
      url: 'http://localhost',
      apiKey: 'test-key',
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await mkdir(contextDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(testConfigDir, { recursive: true, force: true });
  });

  describe('load', () => {
    it('returns empty string when context directory does not exist', async () => {
      await rm(contextDir, { recursive: true, force: true });
      const loader = new ContextLoader(mockConfig);

      const context = await loader.load();

      expect(context).toBe('');
    });

    it('returns empty string when context directory is empty', async () => {
      const loader = new ContextLoader(mockConfig);

      const context = await loader.load();

      expect(context).toBe('');
    });

    it('loads a single context file', async () => {
      await writeFile(join(contextDir, 'readme.md'), '# Project Overview\n\nThis is a test.');
      const loader = new ContextLoader(mockConfig);

      const context = await loader.load();

      expect(context).toContain('=== Context Files ===');
      expect(context).toContain('File: readme.md');
      expect(context).toContain('# Project Overview');
    });

    it('loads multiple context files', async () => {
      await writeFile(join(contextDir, 'file1.txt'), 'Content 1');
      await writeFile(join(contextDir, 'file2.txt'), 'Content 2');
      const loader = new ContextLoader(mockConfig);

      const context = await loader.load();

      expect(context).toContain('File: file1.txt');
      expect(context).toContain('Content 1');
      expect(context).toContain('File: file2.txt');
      expect(context).toContain('Content 2');
    });

    it('loads files from nested directories', async () => {
      await mkdir(join(contextDir, 'subdir'), { recursive: true });
      await writeFile(join(contextDir, 'subdir', 'nested.txt'), 'Nested content');
      const loader = new ContextLoader(mockConfig);

      const context = await loader.load();

      expect(context).toContain('File: subdir/nested.txt');
      expect(context).toContain('Nested content');
    });

    it('caches loaded context', async () => {
      await writeFile(join(contextDir, 'cached.txt'), 'Original');
      const loader = new ContextLoader(mockConfig);

      const firstLoad = await loader.load();

      // Modify file
      await writeFile(join(contextDir, 'cached.txt'), 'Modified');

      const secondLoad = await loader.load();

      // Should still return cached content
      expect(secondLoad).toBe(firstLoad);
      expect(secondLoad).toContain('Original');
    });

    it('formats context with file paths and separators', async () => {
      await writeFile(join(contextDir, 'test.md'), 'Test content');
      const loader = new ContextLoader(mockConfig);

      const context = await loader.load();

      expect(context).toMatch(/File: test\.md\n---\nTest content\n---/);
    });
  });

  describe('reload', () => {
    it('invalidates cache and reloads files', async () => {
      await writeFile(join(contextDir, 'reload.txt'), 'Original');
      const loader = new ContextLoader(mockConfig);

      const firstLoad = await loader.load();
      expect(firstLoad).toContain('Original');

      // Modify file
      await writeFile(join(contextDir, 'reload.txt'), 'Modified');

      // Reload cache
      loader.reload();

      const secondLoad = await loader.load();
      expect(secondLoad).toContain('Modified');
    });
  });
});
