import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { existsSync } from 'node:fs';
import type { AppConfig } from '../config/types.js';

interface ContextFile {
  path: string;
  relativePath: string;
  content: string;
}

export class ContextLoader {
  private cachedContext: string | null = null;

  constructor(private config: AppConfig) {}

  async load(): Promise<string> {
    if (this.cachedContext) {
      return this.cachedContext;
    }

    // Lazy load on first call
    const files = await this.scanContextFiles();
    this.cachedContext = this.formatContext(files);
    return this.cachedContext;
  }

  reload(): void {
    this.cachedContext = null; // Invalidate cache
  }

  private async scanContextFiles(): Promise<ContextFile[]> {
    const contextDir = join(this.config.configDir, 'context');

    if (!existsSync(contextDir)) {
      return [];
    }

    try {
      const files = await this.scanDirectory(contextDir, contextDir);
      return files;
    } catch (error) {
      console.warn(`Warning: Could not load context files: ${error}`);
      return [];
    }
  }

  private async scanDirectory(dir: string, baseDir: string): Promise<ContextFile[]> {
    const files: ContextFile[] = [];

    try {
      const entries = await readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = join(dir, entry.name);

        if (entry.isDirectory()) {
          // Recursively scan subdirectories
          const subFiles = await this.scanDirectory(fullPath, baseDir);
          files.push(...subFiles);
        } else if (entry.isFile()) {
          // Read file content
          try {
            const content = await readFile(fullPath, 'utf-8');
            const relativePath = relative(baseDir, fullPath);

            files.push({
              path: fullPath,
              relativePath,
              content
            });
          } catch (error) {
            console.warn(`Warning: Could not read context file ${fullPath}: ${error}`);
          }
        }
      }
    } catch (error) {
      // Silently skip directories we can't read
    }

    return files;
  }

  private formatContext(files: ContextFile[]): string {
    if (files.length === 0) {
      return '';
    }

    const sections = files.map(file => {
      return `File: ${file.relativePath}\n---\n${file.content}\n---`;
    });

    return `=== Context Files ===\n\n${sections.join('\n\n')}`;
  }
}
