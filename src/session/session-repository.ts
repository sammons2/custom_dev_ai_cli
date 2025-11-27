import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { AppConfig } from '../config/types.js';
import type { Session, SessionRow, MetadataRow } from './types.js';

export class SessionRepository {
  private db: DatabaseSync | null = null;
  private readonly SCHEMA_VERSION = 1;

  constructor(private config: AppConfig) {}

  private async getDb(): Promise<DatabaseSync> {
    // Lazy DB connection on first use
    if (!this.db) {
      this.db = await this.initDatabase();
    }
    return this.db;
  }

  private async initDatabase(): Promise<DatabaseSync> {
    const dbPath = join(this.config.configDir, 'sessions.db');

    // Create config dir if not exists
    await this.ensureConfigDir();

    // Open database (node:sqlite)
    const db = await this.openDatabase(dbPath);

    // Initialize schema (idempotent)
    await this.initializeSchema(db);

    return db;
  }

  private async ensureConfigDir(): Promise<void> {
    await mkdir(this.config.configDir, { recursive: true });
  }

  private async openDatabase(path: string): Promise<DatabaseSync> {
    // Using node:sqlite (experimental)
    const { DatabaseSync } = await import('node:sqlite');
    return new DatabaseSync(path);
  }

  private async initializeSchema(db: DatabaseSync): Promise<void> {
    // Create metadata table (tracks schema version)
    db.exec(`
      CREATE TABLE IF NOT EXISTS _metadata (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    // Get current schema version
    const currentVersion = this.getSchemaVersion(db);

    if (currentVersion === 0) {
      // Fresh database - create schema
      this.createSchemaV1(db);
      this.setSchemaVersion(db, 1);
    } else if (currentVersion < this.SCHEMA_VERSION) {
      // Migration needed
      await this.migrateSchema(db, currentVersion, this.SCHEMA_VERSION);
    }
  }

  private getSchemaVersion(db: DatabaseSync): number {
    try {
      const stmt = db.prepare('SELECT value FROM _metadata WHERE key = ?');
      const result = stmt.get('schema_version') as MetadataRow | undefined;

      return result ? parseInt(result.value, 10) : 0;
    } catch {
      return 0; // Table doesn't exist yet
    }
  }

  private setSchemaVersion(db: DatabaseSync, version: number): void {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO _metadata (key, value)
      VALUES (?, ?)
    `);
    stmt.run('schema_version', version.toString());
  }

  private createSchemaV1(db: DatabaseSync): void {
    db.exec(`
      CREATE TABLE sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        history TEXT NOT NULL,
        created_at INTEGER DEFAULT (strftime('%s', 'now')),
        updated_at INTEGER DEFAULT (strftime('%s', 'now'))
      );

      CREATE INDEX idx_sessions_name ON sessions(name);
      CREATE INDEX idx_sessions_updated ON sessions(updated_at DESC);
    `);
  }

  private async migrateSchema(
    db: DatabaseSync,
    from: number,
    to: number
  ): Promise<void> {
    // Future migrations go here
    // Example:
    // if (from < 2 && to >= 2) {
    //   this.migrateV1ToV2(db);
    // }

    this.setSchemaVersion(db, to);
  }

  async save(session: Session): Promise<void> {
    const db = await this.getDb();

    const historyJson = JSON.stringify(session.history);
    const now = Math.floor(Date.now() / 1000);

    db.prepare(`
      INSERT INTO sessions (name, history, created_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET
        history = excluded.history,
        updated_at = excluded.updated_at
    `).run(session.name, historyJson, now, now);
  }

  async load(name: string): Promise<Session | null> {
    const db = await this.getDb();

    const stmt = db.prepare('SELECT * FROM sessions WHERE name = ?');
    const result = stmt.get(name) as SessionRow | undefined;

    if (!result) return null;

    return {
      name: result.name,
      history: JSON.parse(result.history),
      createdAt: new Date(result.created_at * 1000),
      updatedAt: new Date(result.updated_at * 1000)
    };
  }

  async list(): Promise<string[]> {
    const db = await this.getDb();

    const stmt = db.prepare('SELECT name FROM sessions ORDER BY updated_at DESC');
    const results = stmt.all() as unknown as SessionRow[];

    return results.map(r => r.name);
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}
