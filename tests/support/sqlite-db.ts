/** Real SQLite for adapter tests. Implementation lives in lib/db/node-sqlite so the seed generator shares it. */
export { applyMigrations, createNodeSqliteDb as createSqliteTestDb } from '@/lib/db/node-sqlite';
