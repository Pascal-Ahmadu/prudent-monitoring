/**
 * Store adapter over Drizzle for any SQLite-family driver (D1 in production,
 * node:sqlite via sqlite-proxy in tests). One generic table wrapper serves
 * every table because column keys mirror the domain property names.
 */

import { and, eq, isNull, sql, type InferInsertModel } from 'drizzle-orm';
import type { BaseSQLiteDatabase, SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';
import type { Store, Table } from '@/lib/app/ports';
import { schema } from './schema';

/**
 * Any Drizzle SQLite database. The run-result generic differs per driver
 * (D1Result, SqliteRemoteResult, ...) and is never read by this adapter.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SqliteDb = BaseSQLiteDatabase<'async' | 'sync', any, typeof schema>;

const ROWID = sql`rowid`;

class DrizzleTable<T extends { id: string }, TTable extends SQLiteTable> implements Table<T> {
  constructor(
    private readonly db: SqliteDb,
    private readonly table: TTable,
  ) {}

  private column(key: string): SQLiteColumn {
    const col = (this.table as unknown as Record<string, SQLiteColumn | undefined>)[key];
    if (!col) throw new Error(`Unknown column "${key}"`);
    return col;
  }

  async get(id: string): Promise<T | null> {
    const rows = await this.db.select().from(this.table).where(eq(this.column('id'), id)).limit(1);
    return (rows[0] as T | undefined) ?? null;
  }

  async all(): Promise<T[]> {
    return (await this.db.select().from(this.table).orderBy(ROWID)) as T[];
  }

  async where(filter: Partial<T>): Promise<T[]> {
    const conditions = Object.entries(filter).map(([key, value]) =>
      value === null ? isNull(this.column(key)) : eq(this.column(key), value),
    );
    const query = this.db.select().from(this.table);
    const rows = conditions.length > 0 ? await query.where(and(...conditions)).orderBy(ROWID) : await query.orderBy(ROWID);
    return rows as T[];
  }

  async insert(row: T): Promise<T> {
    await this.db.insert(this.table).values(row as unknown as InferInsertModel<TTable>);
    const stored = await this.get(row.id);
    if (!stored) throw new Error(`Insert into ${String(this.table)} did not persist id ${row.id}`);
    return stored;
  }

  async update(id: string, patch: Partial<Omit<T, 'id'>>): Promise<T> {
    const existing = await this.get(id);
    if (!existing) throw new Error(`No row ${id}`);
    await this.db
      .update(this.table)
      .set(patch as unknown as Partial<InferInsertModel<TTable>>)
      .where(eq(this.column('id'), id));
    const stored = await this.get(id);
    if (!stored) throw new Error(`Update lost row ${id}`);
    return stored;
  }
}

export function createDrizzleStore(db: SqliteDb): Store {
  return {
    users: new DrizzleTable(db, schema.users),
    credentials: new DrizzleTable(db, schema.credentials),
    sessions: new DrizzleTable(db, schema.sessions),
    investors: new DrizzleTable(db, schema.investors),
    investees: new DrizzleTable(db, schema.investees),
    transactions: new DrizzleTable(db, schema.transactions),
    milestones: new DrizzleTable(db, schema.milestones),
    reports: new DrizzleTable(db, schema.reports),
    reportEvents: new DrizzleTable(db, schema.reportEvents),
    evidence: new DrizzleTable(db, schema.evidence),
    repayments: new DrizzleTable(db, schema.repayments),
    alerts: new DrizzleTable(db, schema.alerts),
    recommendations: new DrizzleTable(db, schema.recommendations),
    auditLog: new DrizzleTable(db, schema.auditLog),
    priceSnapshots: new DrizzleTable(db, schema.priceSnapshots),
    fxRates: new DrizzleTable(db, schema.fxRates),
  };
}
