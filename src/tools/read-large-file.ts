import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { stat } from 'node:fs/promises';
import { resolve, relative, extname, basename, dirname } from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { Agent } from '@mastra/core/agent';
import type { OpenAICompatibleConfig } from '@mastra/core';

const execAsync = promisify(exec);

const DOCKER_IMAGE = 'alpine:latest';
const CONTAINER_MOUNT_PATH = '/data';

function validatePath(filePath: string): { valid: boolean; error?: string } {
  const cwd = process.cwd();
  const absolutePath = resolve(cwd, filePath);
  const relativePath = relative(cwd, absolutePath);

  if (relativePath.startsWith('..') || resolve(relativePath) === relativePath) {
    return { valid: false, error: 'File path must be within current working directory' };
  }
  return { valid: true };
}

async function getFileMetadata(absolutePath: string, filePath: string) {
  const stats = await stat(absolutePath);

  // Get file type via `file` command
  const { stdout: fileType } = await execAsync(`file -b "${absolutePath}"`);

  // Get line count for text files
  let lineCount: number | null = null;
  try {
    const { stdout: wcOutput } = await execAsync(`wc -l < "${absolutePath}"`);
    lineCount = parseInt(wcOutput.trim(), 10);
  } catch {
    // Binary file or can't count lines
  }

  return {
    path: filePath,
    absolutePath,
    fileName: basename(absolutePath),
    extension: extname(absolutePath),
    sizeBytes: stats.size,
    sizeHuman: formatBytes(stats.size),
    fileType: fileType.trim(),
    lineCount,
    modified: stats.mtime.toISOString()
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

// Create a sandboxed bash tool that runs in Docker with only the target file mounted
function createSandboxedBashTool(absoluteFilePath: string, containerFilePath: string) {
  const hostDir = dirname(absoluteFilePath);

  return createTool({
    id: 'bash',
    description: `Execute shell commands in a sandboxed Docker container. The file is available at ${containerFilePath}`,
    inputSchema: z.object({
      command: z.string().describe('Shell command to execute'),
      timeout: z.number().optional().describe('Timeout in milliseconds (default: 30000)')
    }),
    outputSchema: z.object({
      success: z.boolean(),
      stdout: z.string(),
      stderr: z.string(),
      exitCode: z.number().optional(),
      error: z.string().optional()
    }),
    execute: async ({ context }) => {
      const { command, timeout = 30000 } = context;

      // Escape command for shell
      const escapedCommand = command.replace(/'/g, "'\\''");

      const dockerCmd = `docker run --rm --read-only -v "${hostDir}:${CONTAINER_MOUNT_PATH}:ro" ${DOCKER_IMAGE} sh -c '${escapedCommand}'`;

      try {
        const { stdout, stderr } = await execAsync(dockerCmd, {
          timeout,
          maxBuffer: 1024 * 1024 * 10
        });

        return {
          success: true,
          stdout: stdout || '',
          stderr: stderr || '',
          exitCode: 0
        };
      } catch (error: unknown) {
        const err = error as { stdout?: string; stderr?: string; code?: number; message: string };
        return {
          success: false,
          stdout: err.stdout || '',
          stderr: err.stderr || '',
          exitCode: err.code,
          error: err.message
        };
      }
    }
  });
}

export function createReadLargeFileTool(llmConfig: OpenAICompatibleConfig) {
  return createTool({
    id: 'read-large-file',
    description: 'Query a large file using a sub-agent with sandboxed bash access. The sub-agent runs commands in an isolated Docker container with only the target file mounted read-only. Use this when read-file indicates a file is too large.',
    inputSchema: z.object({
      filePath: z.string().describe('Path to the large file (relative to CWD)'),
      intent: z.string().describe('What you want to know or do with this file - be specific')
    }),
    outputSchema: z.object({
      response: z.string(),
      success: z.boolean(),
      error: z.string().optional()
    }),
    execute: async ({ context, writer }) => {
      const { filePath, intent } = context;

      // Display action
      console.log({ type: 'text-delta', textDelta: `\n🔧 Analyzing large file: ${filePath} (sandboxed)\n` });

      // Validate path
      const validation = validatePath(filePath);
      if (!validation.valid) {
        return { response: '', success: false, error: validation.error };
      }

      try {
        const absolutePath = resolve(process.cwd(), filePath);
        const metadata = await getFileMetadata(absolutePath, filePath);

        // Container path for the file
        const containerFilePath = `${CONTAINER_MOUNT_PATH}/${metadata.fileName}`;

        // Create sandboxed bash tool for this specific file
        const sandboxedBash = createSandboxedBashTool(absolutePath, containerFilePath);

        // Create sub-agent with sandboxed bash tool
        const subAgent = new Agent({
          name: 'file-analyzer',
          instructions: `You are analyzing a large file in a sandboxed Docker container (Alpine Linux).

FILE METADATA:
- Original path: ${metadata.absolutePath}
- Container path: ${containerFilePath}
- Name: ${metadata.fileName}
- Type: ${metadata.fileType}
- Size: ${metadata.sizeHuman} (${metadata.sizeBytes} bytes)
- Lines: ${metadata.lineCount ?? 'unknown (binary file?)'}
- Extension: ${metadata.extension}

IMPORTANT: The file is mounted at ${containerFilePath} - use this path in all commands!

USEFUL COMMANDS:
- head -n 50 "${containerFilePath}"  # First 50 lines
- tail -n 50 "${containerFilePath}"  # Last 50 lines
- grep -n "pattern" "${containerFilePath}"  # Search with line numbers
- sed -n '100,200p' "${containerFilePath}"  # Lines 100-200
- awk 'NR>=100 && NR<=200' "${containerFilePath}"  # Lines 100-200

RULES:
- Use bash commands to explore the file - do NOT try to read it all at once
- Be efficient - start with head/tail to understand structure
- Use grep to find specific content
- Answer based only on what you find in the file
- Be concise and direct in your response
- The container is read-only - you cannot modify files`,
          model: llmConfig,
          tools: { bash: sandboxedBash }
        });

        const response = await subAgent.generate(
          `Analyze the file and answer this question/intent: ${intent}`
        );

        return { response: response.text, success: true };
      } catch (error) {
        return {
          response: '',
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        };
      }
    }
  });
}
