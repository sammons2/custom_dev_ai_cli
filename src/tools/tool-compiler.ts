import * as esbuild from 'esbuild';
import { mkdir } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { tmpdir } from 'node:os';

export class ToolCompiler {
  private outputDir: string;

  constructor() {
    // Use temp directory for compiled tools
    this.outputDir = join(tmpdir(), 'custom-dev-ai-cli-tools');
  }

  async compile(filePath: string): Promise<string> {
    // Ensure output directory exists
    await mkdir(this.outputDir, { recursive: true });

    // Generate output file path
    const fileName = basename(filePath, '.ts');
    const outFile = join(this.outputDir, `${fileName}.mjs`);

    try {
      // Compile TypeScript to ESM
      await esbuild.build({
        entryPoints: [filePath],
        bundle: false,
        format: 'esm',
        platform: 'node',
        target: 'node24',
        outfile: outFile,
        sourcemap: false,
        minify: false,
      });

      return outFile;
    } catch (error) {
      throw new Error(
        `Failed to compile tool ${filePath}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }
}
