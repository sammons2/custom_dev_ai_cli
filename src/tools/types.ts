import type { z } from 'zod';

// Generic tool definition with proper typing
export interface ToolDefinition<
  TInput extends z.ZodRawShape = z.ZodRawShape,
  TOutput extends z.ZodRawShape = z.ZodRawShape
> {
  id: string;
  description: string;
  inputSchema: z.ZodObject<TInput>;
  outputSchema: z.ZodObject<TOutput>;
  execute: (params: {
    context: z.infer<z.ZodObject<TInput>>
  }) => Promise<z.infer<z.ZodObject<TOutput>>>;
}

// Type-safe tool collection
export type ToolCollection = Record<string, ToolDefinition>;

// Helper type to extract tool by ID
export type ToolById<T extends ToolCollection, K extends keyof T> = T[K];

// Base interface that both Mastra tools and custom tools must have
export interface ToolLike {
  id: string;
  description?: string;
}
