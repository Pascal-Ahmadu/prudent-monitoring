/**
 * Drizzle schema for Cloudflare D1 (SQLite). Column keys match the domain type
 * property names exactly so the generic Store adapter can map rows 1:1.
 * Money is integer kobo; timestamps are ISO 8601 text; JSON columns hold
 * rule data and audit details.
 */

import { sql } from 'drizzle-orm';
import type { ObservedMetric } from '@/lib/domain/types';
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    role: text('role', { enum: ['prudent', 'investor', 'investee'] }).notNull(),
    partyId: text('party_id'),
  },
  (t) => [index('users_party_idx').on(t.partyId)],
);

/** Password hashes live apart from the user row so the User type never carries them. */
export const credentials = sqliteTable('credentials', {
  id: text('id').primaryKey(), // = users.id
  passwordHash: text('password_hash').notNull(),
});

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(), // sha-256 of the bearer token
    userId: text('user_id').notNull(),
    createdAt: text('created_at').notNull(),
    expiresAt: text('expires_at').notNull(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const investors = sqliteTable('investors', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
});

export const investees = sqliteTable('investees', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  sector: text('sector').notNull(),
});

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    investeeId: text('investee_id').notNull(),
    investorId: text('investor_id').notNull(),
    commodity: text('commodity', { enum: ['sesame', 'soybeans', 'lithium'] }).notNull(),
    sector: text('sector').notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    capitalDeployedKobo: integer('capital_deployed_kobo').notNull(),
    expectedVolume: real('expected_volume').notNull(),
    volumeUnit: text('volume_unit').notNull(),
    procurementPricePerUnitKobo: integer('procurement_price_per_unit_kobo').notNull(),
    projectedSellingPricePerUnitKobo: integer('projected_selling_price_per_unit_kobo').notNull(),
    deviationThreshold: real('deviation_threshold').notNull(),
  },
  (t) => [index('transactions_investor_idx').on(t.investorId), index('transactions_investee_idx').on(t.investeeId)],
);

export const milestones = sqliteTable(
  'milestones',
  {
    id: text('id').primaryKey(),
    transactionId: text('transaction_id').notNull(),
    title: text('title').notNull(),
    dueDate: text('due_date').notNull(),
    expectedValue: text('expected_value'),
    status: text('status', { enum: ['pending', 'done'] }).notNull(),
  },
  (t) => [index('milestones_txn_idx').on(t.transactionId)],
);

export const reports = sqliteTable(
  'reports',
  {
    id: text('id').primaryKey(),
    transactionId: text('transaction_id').notNull(),
    status: text('status', { enum: ['draft', 'verified', 'published'] }).notNull(),
    title: text('title').notNull(),
    narrative: text('narrative').notNull(),
    verifiedActualVolume: real('verified_actual_volume'),
    observedMetrics: text('observed_metrics', { mode: 'json' }).$type<ObservedMetric[]>().notNull().default(sql`'[]'`),
    version: integer('version').notNull(),
    createdAt: text('created_at').notNull(),
    createdBy: text('created_by').notNull(),
    verifiedAt: text('verified_at'),
    verifiedBy: text('verified_by'),
    publishedAt: text('published_at'),
    publishedBy: text('published_by'),
  },
  (t) => [index('reports_txn_idx').on(t.transactionId)],
);

export const reportEvents = sqliteTable(
  'report_events',
  {
    id: text('id').primaryKey(),
    reportId: text('report_id').notNull(),
    type: text('type', { enum: ['created', 'verified', 'published', 'amended'] }).notNull(),
    version: integer('version').notNull(),
    actorUserId: text('actor_user_id').notNull(),
    at: text('at').notNull(),
    note: text('note'),
  },
  (t) => [index('report_events_report_idx').on(t.reportId)],
);

export const evidence = sqliteTable(
  'evidence',
  {
    id: text('id').primaryKey(),
    reportId: text('report_id').notNull(),
    fileName: text('file_name').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageKey: text('storage_key').notNull(),
    uploadedAt: text('uploaded_at').notNull(),
    uploadedBy: text('uploaded_by').notNull(),
  },
  (t) => [index('evidence_report_idx').on(t.reportId)],
);

export const repayments = sqliteTable(
  'repayments',
  {
    id: text('id').primaryKey(),
    transactionId: text('transaction_id').notNull(),
    amountKobo: integer('amount_kobo').notNull(),
    paidAt: text('paid_at').notNull(),
  },
  (t) => [index('repayments_txn_idx').on(t.transactionId)],
);

export const alerts = sqliteTable(
  'alerts',
  {
    id: text('id').primaryKey(),
    transactionId: text('transaction_id').notNull(),
    rule: text('rule', { enum: ['procurement_shortfall', 'milestone_overdue', 'adverse_price_move', 'stale_market_data'] }).notNull(),
    severity: text('severity', { enum: ['low', 'medium', 'high'] }).notNull(),
    status: text('status', { enum: ['open', 'acknowledged', 'resolved'] }).notNull(),
    message: text('message').notNull(),
    data: text('data', { mode: 'json' }).$type<Record<string, number | string | null>>().notNull(),
    createdAt: text('created_at').notNull(),
    resolvedAt: text('resolved_at'),
    resolutionNote: text('resolution_note'),
  },
  (t) => [index('alerts_txn_idx').on(t.transactionId), index('alerts_status_idx').on(t.status)],
);

export const recommendations = sqliteTable(
  'recommendations',
  {
    id: text('id').primaryKey(),
    transactionId: text('transaction_id').notNull(),
    alertId: text('alert_id'),
    text: text('text').notNull(),
    createdAt: text('created_at').notNull(),
    createdBy: text('created_by').notNull(),
  },
  (t) => [index('recommendations_txn_idx').on(t.transactionId)],
);

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: text('id').primaryKey(),
    actorUserId: text('actor_user_id').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    at: text('at').notNull(),
    details: text('details', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  },
  (t) => [index('audit_log_entity_idx').on(t.entityType, t.entityId), index('audit_log_at_idx').on(t.at)],
);

export const priceSnapshots = sqliteTable(
  'price_snapshots',
  {
    id: text('id').primaryKey(),
    commodity: text('commodity', { enum: ['sesame', 'soybeans', 'lithium'] }).notNull(),
    pricePerUnit: real('price_per_unit').notNull(),
    currency: text('currency').notNull(),
    unit: text('unit').notNull(),
    source: text('source').notNull(),
    fetchedAt: text('fetched_at').notNull(),
    isSimulated: integer('is_simulated', { mode: 'boolean' }).notNull(),
  },
  (t) => [index('price_snapshots_commodity_idx').on(t.commodity, t.fetchedAt)],
);

export const fxRates = sqliteTable(
  'fx_rates',
  {
    id: text('id').primaryKey(),
    base: text('base').notNull(),
    quote: text('quote').notNull(),
    rate: real('rate').notNull(),
    source: text('source').notNull(),
    fetchedAt: text('fetched_at').notNull(),
  },
  (t) => [index('fx_rates_pair_idx').on(t.base, t.quote, t.fetchedAt)],
);

export const schema = {
  users,
  credentials,
  sessions,
  investors,
  investees,
  transactions,
  milestones,
  reports,
  reportEvents,
  evidence,
  repayments,
  alerts,
  recommendations,
  auditLog,
  priceSnapshots,
  fxRates,
};
