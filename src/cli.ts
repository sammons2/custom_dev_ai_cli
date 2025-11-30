import { VERSION } from './index.js';
import { ConfigLoader } from './config/config-loader.js';
import { ToolCompiler } from './tools/tool-compiler.js';
import { ToolLoader } from './tools/tool-loader.js';
import { ContextLoader } from './knowledge/context-loader.js';
import { AgentFactory } from './agent/agent-factory.js';
import { CLIApp } from './cli/cli-app.js';
import { readFileTool } from './tools/read-file.js';
import { writeFileTool } from './tools/write-file.js';
import { bashTool } from './tools/bash.js';
import { createInterface } from 'node:readline/promises';
import { mkdir } from 'node:fs/promises';
import { Memory } from '@mastra/memory';
import { LibSQLStore } from '@mastra/libsql';

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--version') || args.includes('-v')) {
    console.log(`v${VERSION}`);
    return;
  }

  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      [
        'Custom Dev AI CLI - AI-powered developer assistant',
        '',
        'Usage: custom-dev-ai-cli [options]',
        '',
        'Options:',
        '  -v, --version    Show version',
        '  -h, --help       Show help',
        '',
        'Interactive commands:',
        '  /help            Show available commands',
        '  /save <name>     Save current session',
        '  /load <name>     Load a saved session',
        '  /list            List saved sessions',
        '  /clear           Clear current session',
        '  /tools           List available tools',
        '  /exit            Exit the program',
        '',
        'Configuration:',
        '  Config directory: ~/.custom_dev_ai_cli/',
        '  Create .env file with LLM settings',
        '  Add context files to ./context/',
        '  Add custom tools to ./tools/',
      ].join('\n')
    );
    return;
  }

  // Load configuration
  const configLoadResult = ConfigLoader.load();
  if (configLoadResult.success === false) {
    console.warn(`Failed to load config: ${configLoadResult.message}`);
    return;
  }
  const config = configLoadResult.config;

  // Ensure config directory exists
  await mkdir(config.configDir, { recursive: true });

  // Initialize services
  const toolCompiler = new ToolCompiler();
  const toolLoader = new ToolLoader(config, toolCompiler);
  const contextLoader = new ContextLoader(config);

  // Initialize memory with LibSQL storage
  const storage = new LibSQLStore({
    url: `file:${config.configDir}/memory.db`,
  });
  const memory = new Memory({ storage });

  // Load resources in parallel
  const [builtInTools, dynamicTools, context] = await Promise.all([
    Promise.resolve([readFileTool, writeFileTool, bashTool]),
    toolLoader.loadAll(),
    contextLoader.load(),
  ]);

  // Combine built-in tools (Mastra) with dynamic tools (custom ToolDefinition)
  const allTools = [...builtInTools, ...dynamicTools];

  // Create agent factory
  const agentFactory = new AgentFactory(config, allTools, context, memory);

  // Create CLI app
  const reader = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const app = new CLIApp(config, agentFactory, memory, reader, allTools);

  // Start application
  try {
    await app.start();
  } finally {
    await app.shutdown();
  }
}

// Run and handle errors
main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
