/**
 * @sammons/custom-dev-ai-cli command-line interface
 *
 * This file should remain minimal - all logic should be in core/ modules.
 * Note: Shebang is added by tsup during build
 */

import { VERSION } from './index.js';
import { ConfigLoader } from './config/config-loader.js';
import { ToolCompiler } from './tools/tool-compiler.js';
import { ToolLoader } from './tools/tool-loader.js';
import type { ToolDefinition } from './tools/types.js';
import { ContextLoader } from './knowledge/context-loader.js';
import { SessionRepository } from './session/session-repository.js';
import { AgentFactory } from './agent/agent-factory.js';
import { CLIApp } from './cli/cli-app.js';
import { readFileTool } from './tools/read-file.js';
import { writeFileTool } from './tools/write-file.js';
import { createInterface } from 'node:readline/promises';

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--version') || args.includes('-v')) {
    console.log(`v${VERSION}`);
    return;
  }

  if (args.includes('--help') || args.includes('-h')) {
    console.log('Custom Dev AI CLI - AI-powered developer assistant');
    console.log('\nUsage: custom-dev-ai-cli [options]');
    console.log('\nOptions:');
    console.log('  -v, --version    Show version');
    console.log('  -h, --help       Show help');
    console.log('\nInteractive commands:');
    console.log('  /help            Show available commands');
    console.log('  /save <name>     Save current conversation');
    console.log('  /load <name>     Load saved conversation');
    console.log('  /list            List saved sessions');
    console.log('  /clear           Clear conversation history');
    console.log('  /tools           List available tools');
    console.log('  /exit            Exit the program');
    console.log('\nConfiguration:');
    console.log(`  Config directory: ~/.custom_dev_ai_cli/`);
    console.log('  Create .env file with LLM settings');
    console.log('  Add context files to ./context/');
    console.log('  Add custom tools to ./tools/');
    return;
  }

  // Load configuration
  const configLoadResult = ConfigLoader.load();
  if (configLoadResult.success === false) {
    console.warn(`Failed to load config: ${configLoadResult.message}`);
    return;
  }
  const config = configLoadResult.config;
  // Initialize services
  const toolCompiler = new ToolCompiler();
  const toolLoader = new ToolLoader(config, toolCompiler);
  const contextLoader = new ContextLoader(config);
  const sessionRepo = new SessionRepository(config);

  // Load resources in parallel
  const [builtInTools, dynamicTools, context] = await Promise.all([
    Promise.resolve([readFileTool, writeFileTool]),
    toolLoader.loadAll(),
    contextLoader.load()
  ]);

  // Combine built-in tools (Mastra) with dynamic tools (custom ToolDefinition)
  const allTools = [...builtInTools, ...dynamicTools];

  // Create agent factory
  const agentFactory = new AgentFactory(config, allTools, context);

  // Create CLI app
  const reader = createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const app = new CLIApp(config, agentFactory, sessionRepo, reader, allTools);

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
