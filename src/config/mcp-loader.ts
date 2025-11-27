import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AppConfig } from './types.js';

export interface MCPServerConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

export interface MCPConfig {
  mcpServers: Record<string, MCPServerConfig>;
}

export class MCPLoader {
  constructor(private config: AppConfig) {}

  load(): MCPConfig | null {
    const mcpConfigPath = join(this.config.configDir, 'config', 'mcp.json');

    if (!existsSync(mcpConfigPath)) {
      return null;
    }

    try {
      const content = readFileSync(mcpConfigPath, 'utf-8');
      const config = JSON.parse(content) as MCPConfig;

      // Basic validation
      if (!config.mcpServers || typeof config.mcpServers !== 'object') {
        console.warn('Invalid MCP config: missing mcpServers');
        return null;
      }

      return config;
    } catch (error) {
      console.warn(`Warning: Could not parse MCP config: ${error}`);
      return null;
    }
  }

  // Future: Initialize MCP servers
  async initializeMCPServers(config: MCPConfig): Promise<void> {
    // Placeholder for future MCP integration
    console.log('MCP servers found:', Object.keys(config.mcpServers));
    console.log('Note: MCP integration is not yet implemented');
  }
}
