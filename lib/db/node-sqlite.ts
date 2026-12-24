/**
 * Node-only SQLite database through Drizzle's sqlite-proxy driver over the
 * built-in node:sqlite module. Used by tests and by the seed generator; never
 * bundled into the Worker. Applies the same migrations that
 * `wrangler d1 migrations apply` runs against D1.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import type { Store } from '@/lib/app/ports';
import { createDrizzleStore, type SqliteDb } from './drizzle-store';
import { schema } from './schema';

export const MIGRATIONS_DIR = fileURLToPath(new URL('../../drizzle/migrations/', import.meta.url));

export function applyMigrations(raw: DatabaseSync, dir = MIGRATIONS_DIR): string[] {
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const statement of statements) raw.exec(statement);
  }
  return files;
}

export function createNodeSqliteDb(path = ':memory:'): { db: SqliteDb; raw: DatabaseSync; store: Store } {
  const raw = new DatabaseSync(path);
  applyMigrations(raw);

  const db = drizzle(
    async (sqlText, params, method) => {
      const stmt = raw.prepare(sqlText);
      const bound = params as Parameters<typeof stmt.all>;
      if (method === 'run') {
        stmt.run(...bound);
        return { rows: [] };
      }
      const rows = (stmt.all(...bound) as Record<string, unknown>[]).map((r) => Object.values(r));
      if (method === 'get') return { rows: rows[0] ?? [] };
      return { rows };
    },
    { schema },
  );

  return { db, raw, store: createDrizzleStore(db) };
}
