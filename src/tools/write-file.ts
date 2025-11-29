import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, relative, dirname } from 'node:path';

// Validate that path is within CWD
function validatePath(filePath: string): { valid: boolean; error?: string } {
  const cwd = process.cwd();
  const absolutePath = resolve(cwd, filePath);
  const relativePath = relative(cwd, absolutePath);

  // Check if path is outside CWD
  if (relativePath.startsWith('..') || resolve(relativePath) === relativePath) {
    return {
      valid: false,
      error: 'File path must be within current working directory'
    };
  }

  return { valid: true };
}

export const writeFileTool = createTool({
  id: 'write-file',
  description: 'Write content to a file in the current working directory. Automatically creates parent directories and overwrites existing files.',
  inputSchema: z.object({
    filePath: z.string().describe('Path to write file (relative to CWD)'),
    content: z.string().describe('Content to write'),
    encoding: z.enum(['utf8', 'base64']).optional().describe('Encoding of content (default: utf8)')
  }),
  outputSchema: z.object({
    success: z.boolean(),
    path: z.string(),
    error: z.string().optional()
  }),
  execute: async ({ context, writer }) => {
    const { filePath, content, encoding = 'utf8' } = context;

    // Render the action
    const displayText = `Writing to file: ${filePath}`;

    if (writer) {
      await writer.write({ type: 'text-delta', textDelta: `\n🔧 ${displayText}\n` });
    } else {
      console.log(`\n🔧 ${displayText}\n`);
    }

    // Validate path
    const validation = validatePath(filePath);
    if (!validation.valid) {
      return {
        success: false,
        path: filePath,
        error: validation.error
      };
    }

    try {
      const absolutePath = resolve(process.cwd(), filePath);
      const dir = dirname(absolutePath);

      // Create parent directories if they don't exist
      await mkdir(dir, { recursive: true });

      // Write file based on encoding
      if (encoding === 'base64') {
        // Decode base64 and write as binary
        const buffer = Buffer.from(content, 'base64');
        await writeFile(absolutePath, buffer);
      } else {
        // Write as UTF-8 text
        await writeFile(absolutePath, content, 'utf-8');
      }

      return {
        success: true,
        path: filePath
      };
    } catch (error) {
      return {
        success: false,
        path: filePath,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
});
