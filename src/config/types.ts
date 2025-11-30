import { OpenAICompatibleConfig } from '@mastra/core';

export interface AppConfig {
  appName: string;
  configDir: string;
  llm: OpenAICompatibleConfig;
  maxTokens?: number;
}
