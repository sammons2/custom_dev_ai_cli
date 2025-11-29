import { homedir } from 'node:os';

// Configurable app name - change this to fork/customize
export const APP_NAME = 'custom_dev_ai_cli';

export function getConfigDir(): string {
  return `${homedir()}/.${APP_NAME}`;
}
