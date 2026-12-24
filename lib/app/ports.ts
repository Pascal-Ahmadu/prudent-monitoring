/**
 * Ports (hexagonal architecture). The application layer depends only on these
 * interfaces. Adapters implement them: an in-memory store for tests, Drizzle
 * on Cloudflare D1 in production. Nothing in lib/app or lib/domain may import
 * a concrete adapter.
 */

import type {
  Alert,
  AuditEntry,
  Evidence,
  FxRate,
  InvesteeProfile,
  InvestorProfile,
  Milestone,
  MonitoringReport,
  PriceSnapshot,
  Recommendation,
  Repayment,
  ReportEvent,
  Transaction,
  User,
} from '@/lib/domain/types';

/** Injected time source so rules and audit stamps are deterministic in tests. */
export interface Clock {
  /** ISO 8601 timestamp. */
  now(): string;
}

/** Injected id source. Production uses crypto.randomUUID(); tests use sequential ids. */
export interface IdGenerator {
  next(prefix: string): string;
}

/**
 * Minimal table abstraction. `where` takes an equality filter so a SQL adapter
 * can translate it directly; anything richer belongs in a dedicated query
 * method on the adapter, not here.
 */
export interface Table<T extends { id: string }> {
  get(id: string): Promise<T | null>;
  all(): Promise<T[]>;
  where(filter: Partial<T>): Promise<T[]>;
  insert(row: T): Promise<T>;
  update(id: string, patch: Partial<Omit<T, 'id'>>): Promise<T>;
}

export interface Store {
  users: Table<User>;
  investors: Table<InvestorProfile>;
  investees: Table<InvesteeProfile>;
  transactions: Table<Transaction>;
  milestones: Table<Milestone>;
  reports: Table<MonitoringReport>;
  reportEvents: Table<ReportEvent>;
  evidence: Table<Evidence>;
  repayments: Table<Repayment>;
  alerts: Table<Alert>;
  recommendations: Table<Recommendation>;
  auditLog: Table<AuditEntry>;
  priceSnapshots: Table<PriceSnapshot>;
  fxRates: Table<FxRate>;
}
