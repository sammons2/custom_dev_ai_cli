import type { DatabaseSync } from 'node:sqlite';

export interface Session {
  name: string;
  history: Message[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// Database types
export interface SessionRow {
  id: number;
  name: string;
  history: string;
  created_at: number;
  updated_at: number;
}

export interface MetadataRow {
  key: string;
  value: string;
}

// Re-export node:sqlite types for convenience
export type { DatabaseSync };
