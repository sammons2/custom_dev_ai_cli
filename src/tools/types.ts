import type { Tool } from '@mastra/core';
import type { ZodTypeAny } from 'zod';

// Mastra tool type (returned by createTool)
export type MastraTool = Tool<ZodTypeAny, ZodTypeAny>;
