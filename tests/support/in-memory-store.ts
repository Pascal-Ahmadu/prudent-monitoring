/**
 * In-memory adapters for the application ports. Used by the BDD suite so the
 * full use-case layer runs with no database, no HTTP and no React.
 */

import type { Clock, IdGenerator, Store, Table } from '@/lib/app/ports';

export class InMemoryTable<T extends { id: string }> implements Table<T> {
  private readonly rows = new Map<string, T>();

  async get(id: string): Promise<T | null> {
    const row = this.rows.get(id);
    return row ? structuredClone(row) : null;
  }

  async all(): Promise<T[]> {
    return [...this.rows.values()].map((r) => structuredClone(r));
  }

  async where(filter: Partial<T>): Promise<T[]> {
    const entries = Object.entries(filter) as [keyof T, unknown][];
    return (await this.all()).filter((row) => entries.every(([k, v]) => row[k] === v));
  }

  async insert(row: T): Promise<T> {
    if (this.rows.has(row.id)) throw new Error(`Duplicate id ${row.id}`);
    this.rows.set(row.id, structuredClone(row));
    return structuredClone(row);
  }

  async update(id: string, patch: Partial<Omit<T, 'id'>>): Promise<T> {
    const existing = this.rows.get(id);
    if (!existing) throw new Error(`No row ${id}`);
    const next = { ...existing, ...patch, id } as T;
    this.rows.set(id, next);
    return structuredClone(next);
  }
}

export function createInMemoryStore(): Store {
  return {
    users: new InMemoryTable(),
    investors: new InMemoryTable(),
    investees: new InMemoryTable(),
    transactions: new InMemoryTable(),
    milestones: new InMemoryTable(),
    reports: new InMemoryTable(),
    reportEvents: new InMemoryTable(),
    evidence: new InMemoryTable(),
    repayments: new InMemoryTable(),
    alerts: new InMemoryTable(),
    recommendations: new InMemoryTable(),
    auditLog: new InMemoryTable(),
    priceSnapshots: new InMemoryTable(),
    fxRates: new InMemoryTable(),
  };
}

export class FixedClock implements Clock {
  constructor(private iso: string) {}

  now(): string {
    return this.iso;
  }

  set(iso: string): void {
    this.iso = iso;
  }
}

export class SequentialIds implements IdGenerator {
  private readonly counters = new Map<string, number>();

  next(prefix: string): string {
    const n = (this.counters.get(prefix) ?? 0) + 1;
    this.counters.set(prefix, n);
    return `${prefix}-${n}`;
  }
}
