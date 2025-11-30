import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ToolLoader } from './tool-loader.js';
import { ToolCompiler } from './tool-compiler.js';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppConfig } from '../config/types.js';

// Suppress console output during tests
vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('ToolLoader', () => {
  const testConfigDir = join(process.cwd(), '__test_loader_config__');
  const toolsDir = join(testConfigDir, 'tools');

  const mockConfig: AppConfig = {
    appName: 'test-app',
    configDir: testConfigDir,
    llm: {
      id: 'test/model',
      url: 'http://localhost',
      apiKey: 'test-key',
    },
  };

  let compiler: ToolCompiler;
  let loader: ToolLoader;

  beforeEach(async () => {
    vi.clearAllMocks();
    compiler = new ToolCompiler();
    loader = new ToolLoader(mockConfig, compiler);
    await mkdir(toolsDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(testConfigDir, { recursive: true, force: true });
  });

  describe('loadAll', () => {
    it('returns empty array when tools directory does not exist', async () => {
      // Remove the tools directory
      await rm(toolsDir, { recursive: true, force: true });

      const tools = await loader.loadAll();

      expect(tools).toEqual([]);
    });

    it('returns empty array when tools directory is empty', async () => {
      const tools = await loader.loadAll();

      expect(tools).toEqual([]);
    });

    it('loads a valid tool', async () => {
      const toolContent = `
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const tool = createTool({
  id: 'test-tool',
  description: 'A test tool',
  inputSchema: z.object({
    input: z.string(),
  }),
  outputSchema: z.object({
    output: z.string(),
  }),
  execute: async ({ context }) => {
    return { output: context.input };
  },
});
`;
      await writeFile(join(toolsDir, 'test-tool.ts'), toolContent);

      const tools = await loader.loadAll();

      expect(tools).toHaveLength(1);
      expect(tools[0].id).toBe('test-tool');
      expect(tools[0].description).toBe('A test tool');
    });

    it('loads multiple tools', async () => {
      const tool1Content = `
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const tool = createTool({
  id: 'tool-1',
  description: 'Tool 1',
  inputSchema: z.object({}),
  outputSchema: z.object({}),
  execute: async () => ({}),
});
`;
      const tool2Content = `
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const tool = createTool({
  id: 'tool-2',
  description: 'Tool 2',
  inputSchema: z.object({}),
  outputSchema: z.object({}),
  execute: async () => ({}),
});
`;
      await writeFile(join(toolsDir, 'tool1.ts'), tool1Content);
      await writeFile(join(toolsDir, 'tool2.ts'), tool2Content);

      const tools = await loader.loadAll();

      expect(tools).toHaveLength(2);
      const ids = tools.map((t) => t.id);
      expect(ids).toContain('tool-1');
      expect(ids).toContain('tool-2');
    });

    it('skips files without tool export', async () => {
      const invalidContent = `
export const notATool = 'hello';
`;
      await writeFile(join(toolsDir, 'invalid.ts'), invalidContent);

      const tools = await loader.loadAll();

      expect(tools).toEqual([]);
      expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("does not export 'tool'"));
    });

    it('skips tools missing required properties', async () => {
      const invalidContent = `
export const tool = {
  // Missing id and description
  someProperty: 'value',
};
`;
      await writeFile(join(toolsDir, 'missing-props.ts'), invalidContent);

      const tools = await loader.loadAll();

      expect(tools).toEqual([]);
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('missing required properties')
      );
    });

    it('ignores non-TypeScript files', async () => {
      await writeFile(join(toolsDir, 'readme.md'), '# Tools');
      await writeFile(join(toolsDir, 'config.json'), '{}');

      const tools = await loader.loadAll();

      expect(tools).toEqual([]);
    });

    it('handles compilation errors gracefully', async () => {
      const invalidTs = `
export const tool = {
  broken syntax here {{{
`;
      await writeFile(join(toolsDir, 'broken.ts'), invalidTs);

      const tools = await loader.loadAll();

      expect(tools).toEqual([]);
      expect(console.warn).toHaveBeenCalled();
    });

    it('logs loaded tools', async () => {
      const toolContent = `
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const tool = createTool({
  id: 'logged-tool',
  description: 'A logged tool',
  inputSchema: z.object({}),
  outputSchema: z.object({}),
  execute: async () => ({}),
});
`;
      await writeFile(join(toolsDir, 'logged.ts'), toolContent);

      await loader.loadAll();

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('Loaded dynamic tool: logged-tool')
      );
    });
  });
});
