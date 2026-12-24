/**
 * Who can see and do what. Pure predicates over domain types; the application
 * layer applies them to every read and write, the UI only uses them for hints.
 *
 * Investees own records, Prudent maintains them, investors have mandated access.
 */

import type { MonitoringReport, Session, Transaction } from '@/lib/domain/types';

export type { Session } from '@/lib/domain/types';

export type Scope =
  | { kind: 'prudent' }
  | { kind: 'investor'; investorId: string }
  | { kind: 'investee'; investeeId: string };

export function scopeFor(session: Session): Scope {
  switch (session.role) {
    case 'prudent':
      return { kind: 'prudent' };
    case 'investor':
      if (!session.partyId) throw new Error('Investor session has no investor attached');
      return { kind: 'investor', investorId: session.partyId };
    case 'investee':
      if (!session.partyId) throw new Error('Investee session has no investee attached');
      return { kind: 'investee', investeeId: session.partyId };
  }
}

export function canViewTransaction(scope: Scope, transaction: Transaction): boolean {
  switch (scope.kind) {
    case 'prudent':
      return true;
    case 'investor':
      return transaction.investorId === scope.investorId;
    case 'investee':
      return transaction.investeeId === scope.investeeId;
  }
}

export function visibleTransactions(scope: Scope, transactions: Transaction[]): Transaction[] {
  return transactions.filter((t) => canViewTransaction(scope, t));
}

/** Prudent sees every status; everyone else sees only published reports on transactions in scope. */
export function canViewReport(scope: Scope, report: MonitoringReport, transaction: Transaction): boolean {
  if (report.transactionId !== transaction.id) return false;
  if (!canViewTransaction(scope, transaction)) return false;
  if (scope.kind === 'prudent') return true;
  return report.status === 'published';
}

/** Only Prudent writes. Investors and investees are read-only parties. */
export function canWrite(scope: Scope): boolean {
  return scope.kind === 'prudent';
}

/** An investee cannot revoke an investor's authorised access; only Prudent changes assignments. */
export function canRevokeInvestorAccess(scope: Scope): boolean {
  return scope.kind === 'prudent';
}

export function canViewAuditLog(scope: Scope): boolean {
  return scope.kind === 'prudent';
}

/** Distinct investor ids with access to the transactions visible in this scope. */
export function investorsWithAccess(scope: Scope, transactions: Transaction[]): string[] {
  return [...new Set(visibleTransactions(scope, transactions).map((t) => t.investorId))];
}
