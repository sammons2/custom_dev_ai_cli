import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ToolCompiler } from './tool-compiler.js';
import { writeFile, mkdir, rm, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { existsSync } from 'node:fs';

describe('ToolCompiler', () => {
  const testDir = join(process.cwd(), '__test_compiler_fixtures__');
  let compiler: ToolCompiler;

  beforeEach(async () => {
    compiler = new ToolCompiler();
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  describe('compile', () => {
    it('compiles a simple TypeScript file to ESM', async () => {
      const tsContent = `
export const greeting = 'Hello, World!';
export function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
`;
      const tsFile = join(testDir, 'simple.ts');
      await writeFile(tsFile, tsContent);

      const outputPath = await compiler.compile(tsFile);

      expect(outputPath).toContain('simple.mjs');
      expect(existsSync(outputPath)).toBe(true);

      // Verify output is valid ESM
      const compiled = await readFile(outputPath, 'utf-8');
      expect(compiled).toContain('export');
    });

    it('compiles TypeScript with type annotations', async () => {
      const tsContent = `
interface Config {
  name: string;
  value: number;
}

export function createConfig(name: string, value: number): Config {
  return { name, value };
}
`;
      const tsFile = join(testDir, 'typed.ts');
      await writeFile(tsFile, tsContent);

      const outputPath = await compiler.compile(tsFile);

      expect(existsSync(outputPath)).toBe(true);
      // Type annotations should be stripped
      const compiled = await readFile(outputPath, 'utf-8');
      expect(compiled).not.toContain(': Config');
    });

    it('throws error for invalid TypeScript', async () => {
      const tsContent = `
export function broken( {
  // Missing closing parenthesis and syntax error
}
`;
      const tsFile = join(testDir, 'invalid.ts');
      await writeFile(tsFile, tsContent);

      await expect(compiler.compile(tsFile)).rejects.toThrow('Failed to compile tool');
    });

    it('throws error for non-existent file', async () => {
      await expect(compiler.compile(join(testDir, 'nonexistent.ts'))).rejects.toThrow();
    });

    it('outputs to temp directory', async () => {
      const tsContent = `export const test = true;`;
      const tsFile = join(testDir, 'temp.ts');
      await writeFile(tsFile, tsContent);

      const outputPath = await compiler.compile(tsFile);

      expect(outputPath).toContain('custom-dev-ai-cli-tools');
    });

    it('compiles modern TypeScript features', async () => {
      const tsContent = `
export const nullishCoalescing = (x: string | null) => x ?? 'default';
export const optionalChaining = (obj: { a?: { b?: string } }) => obj?.a?.b;
`;
      const tsFile = join(testDir, 'modern.ts');
      await writeFile(tsFile, tsContent);

      const outputPath = await compiler.compile(tsFile);

      expect(existsSync(outputPath)).toBe(true);
    });
  });
});
