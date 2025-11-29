import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

export const bashTool = createTool({
  id: 'bash',
  description: 'Execute shell commands in the current working directory. Returns stdout, stderr, and exit code.',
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
  execute: async ({ context, writer }) => {
    const { command, timeout = 30000 } = context;

    // Render the action
    const displayText = `Running command: ${command}`;

    if (writer) {
      await writer.write({ type: 'text-delta', textDelta: `\n🔧 ${displayText}\n` });
    } else {
      console.log(`\n🔧 ${displayText}\n`);
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: process.cwd(),
        timeout,
        maxBuffer: 1024 * 1024 * 10, // 10MB buffer
        shell: '/bin/bash'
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
