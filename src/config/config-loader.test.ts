import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ConfigLoader } from './config-loader.js';

// Mock fs module
vi.mock('node:fs', () => ({
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
}));

// Mock constants
vi.mock('./constants.js', () => ({
  APP_NAME: 'test-app',
  getConfigDir: () => '/home/test/.custom_dev_ai_cli',
}));

import { existsSync, readFileSync } from 'node:fs';

describe('ConfigLoader', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetAllMocks();
    // Reset environment
    process.env = { ...originalEnv };
    // Clear LLM env vars
    delete process.env.LLM_PROVIDER_ID;
    delete process.env.LLM_BASE_URL;
    delete process.env.LLM_MODEL;
    delete process.env.LLM_API_KEY;
    delete process.env.LLM_MAX_TOKENS;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('load', () => {
    it('returns error when LLM_PROVIDER_ID is missing', () => {
      vi.mocked(existsSync).mockReturnValue(false);

      const result = ConfigLoader.load();

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.message).toContain('LLM_PROVIDER_ID');
      }
    });

    it('returns error when LLM_BASE_URL is missing', () => {
      vi.mocked(existsSync).mockReturnValue(false);
      process.env.LLM_PROVIDER_ID = 'openai';

      const result = ConfigLoader.load();

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.message).toContain('LLM_BASE_URL');
      }
    });

    it('returns error when LLM_MODEL is missing', () => {
      vi.mocked(existsSync).mockReturnValue(false);
      process.env.LLM_PROVIDER_ID = 'openai';
      process.env.LLM_BASE_URL = 'https://api.openai.com';

      const result = ConfigLoader.load();

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.message).toContain('LLM_MODEL');
      }
    });

    it('returns error when LLM_API_KEY is missing', () => {
      vi.mocked(existsSync).mockReturnValue(false);
      process.env.LLM_PROVIDER_ID = 'openai';
      process.env.LLM_BASE_URL = 'https://api.openai.com';
      process.env.LLM_MODEL = 'gpt-4';

      const result = ConfigLoader.load();

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.message).toContain('LLM_API_KEY');
      }
    });

    it('returns config when all required env vars are present', () => {
      vi.mocked(existsSync).mockReturnValue(false);
      process.env.LLM_PROVIDER_ID = 'openai';
      process.env.LLM_BASE_URL = 'https://api.openai.com';
      process.env.LLM_MODEL = 'gpt-4';
      process.env.LLM_API_KEY = 'sk-test-key';

      const result = ConfigLoader.load();

      expect(result.success).toBe(true);
      if (result.success) {
        // Use type assertion since OpenAICompatibleConfig is an overloaded type
        const llm = result.config.llm as { id?: string; url?: string; apiKey?: string };
        expect(llm.id).toBe('openai/gpt-4');
        expect(llm.url).toBe('https://api.openai.com');
        expect(llm.apiKey).toBe('sk-test-key');
        expect(result.config.appName).toBe('test-app');
      }
    });

    it('parses LLM_MAX_TOKENS when provided', () => {
      vi.mocked(existsSync).mockReturnValue(false);
      process.env.LLM_PROVIDER_ID = 'openai';
      process.env.LLM_BASE_URL = 'https://api.openai.com';
      process.env.LLM_MODEL = 'gpt-4';
      process.env.LLM_API_KEY = 'sk-test-key';
      process.env.LLM_MAX_TOKENS = '4096';

      const result = ConfigLoader.load();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.config.maxTokens).toBe(4096);
      }
    });

    it('loads env vars from .env file', () => {
      vi.mocked(existsSync).mockImplementation((path) => {
        return path === `${process.cwd()}/.env`;
      });
      vi.mocked(readFileSync).mockReturnValue(`
LLM_PROVIDER_ID=vllm
LLM_BASE_URL=http://localhost:8000
LLM_MODEL=llama-3
LLM_API_KEY=local-key
`);

      const result = ConfigLoader.load();

      expect(result.success).toBe(true);
      if (result.success) {
        const llm = result.config.llm as { id?: string };
        expect(llm.id).toBe('vllm/llama-3');
      }
    });

    it('process.env overrides .env file values', () => {
      vi.mocked(existsSync).mockImplementation((path) => {
        return path === `${process.cwd()}/.env`;
      });
      vi.mocked(readFileSync).mockReturnValue(`
LLM_PROVIDER_ID=vllm
LLM_BASE_URL=http://localhost:8000
LLM_MODEL=llama-3
LLM_API_KEY=local-key
`);
      // Override with process.env
      process.env.LLM_MODEL = 'gpt-4-override';

      const result = ConfigLoader.load();

      expect(result.success).toBe(true);
      if (result.success) {
        const llm = result.config.llm as { id?: string };
        expect(llm.id).toBe('vllm/gpt-4-override');
      }
    });

    it('handles quoted values in .env file', () => {
      vi.mocked(existsSync).mockImplementation((path) => {
        return path === `${process.cwd()}/.env`;
      });
      vi.mocked(readFileSync).mockReturnValue(`
LLM_PROVIDER_ID="openai"
LLM_BASE_URL='https://api.openai.com'
LLM_MODEL=gpt-4
LLM_API_KEY="sk-test"
`);

      const result = ConfigLoader.load();

      expect(result.success).toBe(true);
      if (result.success) {
        const llm = result.config.llm as { id?: string; apiKey?: string };
        expect(llm.id).toBe('openai/gpt-4');
        expect(llm.apiKey).toBe('sk-test');
      }
    });

    it('ignores comments and empty lines in .env file', () => {
      vi.mocked(existsSync).mockImplementation((path) => {
        return path === `${process.cwd()}/.env`;
      });
      vi.mocked(readFileSync).mockReturnValue(`
# This is a comment
LLM_PROVIDER_ID=openai

# Another comment
LLM_BASE_URL=https://api.openai.com
LLM_MODEL=gpt-4
LLM_API_KEY=sk-test
`);

      const result = ConfigLoader.load();

      expect(result.success).toBe(true);
    });
  });
});
