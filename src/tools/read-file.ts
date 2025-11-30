import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { encode } from 'gpt-tokenizer';

const MAX_TOKENS = 8000;

// Detect if a file is binary based on extension
function isBinaryFile(filePath: string): boolean {
  const binaryExtensions = [
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.bmp',
    '.ico',
    '.webp',
    '.mp3',
    '.wav',
    '.ogg',
    '.mp4',
    '.avi',
    '.mov',
    '.pdf',
    '.zip',
    '.tar',
    '.gz',
    '.7z',
    '.exe',
    '.dll',
    '.so',
    '.dylib',
    '.woff',
    '.woff2',
    '.ttf',
    '.eot',
  ];

  const ext = filePath.toLowerCase().substring(filePath.lastIndexOf('.'));
  return binaryExtensions.includes(ext);
}

// Validate that path is within CWD
function validatePath(filePath: string): { valid: boolean; error?: string } {
  const cwd = process.cwd();
  const absolutePath = resolve(cwd, filePath);
  const relativePath = relative(cwd, absolutePath);

  // Check if path is outside CWD
  if (relativePath.startsWith('..') || resolve(relativePath) === relativePath) {
    return {
      valid: false,
      error: 'File path must be within current working directory',
    };
  }

  return { valid: true };
}

export const readFileTool = createTool({
  id: 'read-file',
  description:
    'Read one or more files from the current working directory. Supports text and binary files. For large files (>8000 tokens), use read-large-file tool instead.',
  inputSchema: z.object({
    filePaths: z.array(z.string()).describe('Array of file paths to read (relative to CWD)'),
  }),
  outputSchema: z.object({
    files: z.array(
      z.object({
        path: z.string(),
        content: z.string(),
        encoding: z.enum(['utf8', 'base64']),
        tokenCount: z.number(),
        tooLarge: z.boolean(),
        success: z.boolean(),
        error: z.string().optional(),
      })
    ),
  }),
  execute: async ({ context }) => {
    const { filePaths } = context;

    // Render the action
    const fileList = filePaths.join(', ');
    const displayText = `Reading file${filePaths.length > 1 ? 's' : ''}: ${fileList}`;

    console.log(`\n🔧 ${displayText}\n`);

    const results = [];

    for (const filePath of filePaths) {
      // Validate path
      const validation = validatePath(filePath);
      if (!validation.valid) {
        results.push({
          path: filePath,
          content: '',
          encoding: 'utf8' as const,
          tokenCount: 0,
          tooLarge: false,
          success: false,
          error: validation.error,
        });
        continue;
      }

      try {
        const absolutePath = resolve(process.cwd(), filePath);
        const isBinary = isBinaryFile(absolutePath);

        if (isBinary) {
          // Read as binary and encode as base64
          const buffer = await readFile(absolutePath);
          const content = buffer.toString('base64');
          results.push({
            path: filePath,
            content,
            encoding: 'base64' as const,
            tokenCount: 0, // Token count not applicable for binary
            tooLarge: false,
            success: true,
          });
        } else {
          // Read as UTF-8 text
          const content = await readFile(absolutePath, 'utf-8');
          const tokenCount = encode(content).length;

          if (tokenCount > MAX_TOKENS) {
            // File too large - return message directing to read-large-file
            results.push({
              path: filePath,
              content: `File "${filePath}" is too large (${tokenCount} tokens). Use bash or alternative methods to inspect the file.`,
              encoding: 'utf8' as const,
              tokenCount,
              tooLarge: true,
              success: true,
            });
          } else {
            results.push({
              path: filePath,
              content,
              encoding: 'utf8' as const,
              tokenCount,
              tooLarge: false,
              success: true,
            });
          }
        }
      } catch (error) {
        results.push({
          path: filePath,
          content: '',
          encoding: 'utf8' as const,
          tokenCount: 0,
          tooLarge: false,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return { files: results };
  },
});
