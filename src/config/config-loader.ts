import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_NAME, getConfigDir } from './constants.js';
import type { AppConfig } from './types.js';

export class ConfigLoader {
  // Pure function, no state
  static load(): { success: true; config: AppConfig } | { success: false; message: string } {
    // Load env files with precedence
    const envVars = this.loadEnvFiles();
    if (!envVars.LLM_PROVIDER_ID) {
      return {
        success: false,
        message: `Missing LLM_PROVIDER_ID such as vllm or openai`,
      };
    }
    if (!envVars.LLM_BASE_URL) {
      return {
        success: false,
        message: `Missing LLM_BASE_URL`,
      };
    }
    if (!envVars.LLM_MODEL) {
      return {
        success: false,
        message: `Missing LLM_MODEL`,
      };
    }
    if (!envVars.LLM_API_KEY) {
      return {
        success: false,
        message: `Missing LLM_API_KEY`,
      };
    }

    // Parse thinking config
    const thinking = this.parseThinkingConfig(envVars);

    return {
      success: true,
      config: {
        appName: APP_NAME,
        configDir: getConfigDir(),
        llm: {
          id: `${envVars.LLM_PROVIDER_ID}/${envVars.LLM_MODEL}`,
          url: envVars.LLM_BASE_URL,
          apiKey: envVars.LLM_API_KEY,
        },
        maxTokens: envVars.LLM_MAX_TOKENS ? parseInt(envVars.LLM_MAX_TOKENS, 10) : undefined,
        debug: envVars.DEBUG === '1' || envVars.DEBUG?.toLowerCase() === 'true',
        thinking,
      },
    };
  }

  private static parseThinkingConfig(
    envVars: Record<string, string>
  ): AppConfig['thinking'] | undefined {
    const reasoningEffort = envVars.REASONING_EFFORT as 'low' | 'medium' | 'high' | undefined;
    const thinkingBudget = envVars.THINKING_BUDGET
      ? parseInt(envVars.THINKING_BUDGET, 10)
      : undefined;

    if (!reasoningEffort && !thinkingBudget) {
      return undefined;
    }

    return {
      reasoningEffort:
        reasoningEffort && ['low', 'medium', 'high'].includes(reasoningEffort)
          ? reasoningEffort
          : undefined,
      thinkingBudget: thinkingBudget && thinkingBudget >= 1024 ? thinkingBudget : undefined,
    };
  }

  private static loadEnvFiles(): Record<string, string> {
    // Precedence (highest to lowest):
    // 1. Process environment variables (already set)
    // 2. ~/.custom_dev_ai_cli/.env (user config)
    // 3. ./.env (project root)

    const envVars: Record<string, string> = {};

    // Load project .env (lowest priority)
    const projectEnv = this.parseEnvFile(join(process.cwd(), '.env'));
    Object.assign(envVars, projectEnv);

    // Load user .env (overrides project)
    const userEnv = this.parseEnvFile(join(getConfigDir(), '.env'));
    Object.assign(envVars, userEnv);

    // Process env wins (highest priority)
    // Filter out undefined values from process.env
    const filteredProcessEnv: Record<string, string> = {};
    for (const [key, value] of Object.entries(process.env)) {
      if (value !== undefined) {
        filteredProcessEnv[key] = value;
      }
    }
    return { ...envVars, ...filteredProcessEnv };
  }

  private static parseEnvFile(path: string): Record<string, string> {
    if (!existsSync(path)) {
      return {};
    }

    const envVars: Record<string, string> = {};

    try {
      const content = readFileSync(path, 'utf-8');
      const lines = content.split('\n');

      for (const line of lines) {
        // Skip empty lines and comments
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) {
          continue;
        }

        // Parse KEY=value format
        const match = trimmed.match(/^([^=]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          let value = match[2].trim();

          // Remove quotes if present
          if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
          ) {
            value = value.slice(1, -1);
          }

          envVars[key] = value;
        }
      }
    } catch {
      // Silently ignore file read errors
      console.warn(`Warning: Could not parse ${path}`);
    }

    return envVars;
  }
}
