import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import type { AppConfig } from '../config/types.js';
import type { ToolDefinition } from './types.js';
import { ToolCompiler } from './tool-compiler.js';

export class ToolLoader {
  constructor(
    private config: AppConfig,
    private compiler: ToolCompiler
  ) {}

  async loadAll(): Promise<ToolDefinition[]> {
    const toolsDir = join(this.config.configDir, 'tools');

    // Check if tools directory exists
    if (!existsSync(toolsDir)) {
      return [];
    }

    try {
      // Scan for .ts files
      const toolFiles = await this.scanToolFiles(toolsDir);

      // Compile and load tools
      const tools = await Promise.all(
        toolFiles.map(f => this.loadTool(f))
      );

      // Filter out nulls (failed loads) and narrow to ToolDefinition[]
      return tools.filter((t): t is ToolDefinition => t !== null);
    } catch (error) {
      console.warn(`Warning: Could not load dynamic tools: ${error}`);
      return [];
    }
  }

  private async scanToolFiles(toolsDir: string): Promise<string[]> {
    try {
      const entries = await readdir(toolsDir, { withFileTypes: true });
      const toolFiles = entries
        .filter(entry => entry.isFile() && entry.name.endsWith('.ts'))
        .map(entry => join(toolsDir, entry.name));

      return toolFiles;
    } catch (error) {
      return [];
    }
  }

  private async loadTool(filePath: string): Promise<ToolDefinition | null> {
    try {
      // Compile the tool
      const compiledPath = await this.compiler.compile(filePath);

      // Dynamic import returns unknown, need to validate
      const module = await import(compiledPath) as { tool?: unknown };

      // Validate tool export
      if (!module.tool) {
        console.warn(`Warning: Tool ${filePath} does not export 'tool'`);
        return null;
      }

      // Validate tool shape using type guard
      if (!this.isValidTool(module.tool)) {
        console.warn(`Warning: Tool ${filePath} is missing required properties`);
        return null;
      }

      console.log(`Loaded dynamic tool: ${module.tool.id}`);
      return module.tool;
    } catch (error) {
      console.warn(`Warning: Failed to load tool ${filePath}: ${error}`);
      return null;
    }
  }

  private isValidTool(tool: unknown): tool is ToolDefinition {
    if (typeof tool !== 'object' || tool === null) {
      return false;
    }

    const t = tool as Partial<ToolDefinition>;

    return (
      typeof t.id === 'string' &&
      typeof t.description === 'string' &&
      typeof t.execute === 'function' &&
      t.inputSchema !== undefined &&
      t.outputSchema !== undefined
    );
  }
}
