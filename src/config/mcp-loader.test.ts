import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MCPLoader } from './mcp-loader.js';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppConfig } from './types.js';

// Suppress console output during tests
vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('MCPLoader', () => {
  const testConfigDir = join(process.cwd(), '__test_mcp_config__');
  const mcpConfigDir = join(testConfigDir, 'config');
  const mcpConfigPath = join(mcpConfigDir, 'mcp.json');

  const mockConfig: AppConfig = {
    appName: 'test-app',
    configDir: testConfigDir,
    llm: {
      id: 'test/model',
      url: 'http://localhost',
      apiKey: 'test-key',
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await mkdir(mcpConfigDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(testConfigDir, { recursive: true, force: true });
  });

  describe('load', () => {
    it('returns null when mcp.json does not exist', () => {
      const loader = new MCPLoader(mockConfig);

      const config = loader.load();

      expect(config).toBeNull();
    });

    it('loads a valid mcp.json config', async () => {
      const mcpConfig = {
        mcpServers: {
          'sqlite-server': {
            command: 'npx',
            args: ['-y', '@anthropic/mcp-server-sqlite'],
            env: { DATABASE_PATH: '/path/to/db' },
          },
        },
      };
      await writeFile(mcpConfigPath, JSON.stringify(mcpConfig));
      const loader = new MCPLoader(mockConfig);

      const config = loader.load();

      expect(config).not.toBeNull();
      expect(config?.mcpServers['sqlite-server']).toEqual(mcpConfig.mcpServers['sqlite-server']);
    });

    it('loads config with multiple servers', async () => {
      const mcpConfig = {
        mcpServers: {
          server1: { command: 'server1-cmd' },
          server2: { command: 'server2-cmd', args: ['--flag'] },
        },
      };
      await writeFile(mcpConfigPath, JSON.stringify(mcpConfig));
      const loader = new MCPLoader(mockConfig);

      const config = loader.load();

      expect(config?.mcpServers).toHaveProperty('server1');
      expect(config?.mcpServers).toHaveProperty('server2');
    });

    it('returns null for invalid JSON', async () => {
      await writeFile(mcpConfigPath, '{ invalid json }');
      const loader = new MCPLoader(mockConfig);

      const config = loader.load();

      expect(config).toBeNull();
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Could not parse MCP config')
      );
    });

    it('returns null when mcpServers is missing', async () => {
      await writeFile(mcpConfigPath, JSON.stringify({ otherKey: 'value' }));
      const loader = new MCPLoader(mockConfig);

      const config = loader.load();

      expect(config).toBeNull();
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Invalid MCP config: missing mcpServers')
      );
    });

    it('returns null when mcpServers is not an object', async () => {
      await writeFile(mcpConfigPath, JSON.stringify({ mcpServers: 'not-an-object' }));
      const loader = new MCPLoader(mockConfig);

      const config = loader.load();

      expect(config).toBeNull();
    });
  });

  describe('initializeMCPServers', () => {
    it('logs server names (placeholder implementation)', async () => {
      const mcpConfig = {
        mcpServers: {
          server1: { command: 'cmd1' },
          server2: { command: 'cmd2' },
        },
      };
      const loader = new MCPLoader(mockConfig);

      await loader.initializeMCPServers(mcpConfig);

      expect(console.log).toHaveBeenCalledWith('MCP servers found:', ['server1', 'server2']);
      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('MCP integration is not yet implemented')
      );
    });
  });
});
