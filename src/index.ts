/**
 * @sammons/custom-dev-ai-cli library entry point
 *
 * This file exports the public API for programmatic usage.
 * For CLI usage, see the binary installed via npm.
 */

// Version
export const VERSION = '1.0.0';

// Configuration
export * from './config/constants.js';
export * from './config/types.js';
export { ConfigLoader } from './config/config-loader.js';
export { MCPLoader } from './config/mcp-loader.js';

// Tools
export { readFileTool } from './tools/read-file.js';
export { writeFileTool } from './tools/write-file.js';
export { ToolLoader } from './tools/tool-loader.js';
export { ToolCompiler } from './tools/tool-compiler.js';

// Knowledge/Context
export { ContextLoader } from './knowledge/context-loader.js';

// Session Management
export * from './session/types.js';
export { SessionRepository } from './session/session-repository.js';

// Agent
export { AgentFactory } from './agent/agent-factory.js';

// CLI
export { CLIApp } from './cli/cli-app.js';
