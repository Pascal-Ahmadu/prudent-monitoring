import { describe, expect, it } from 'vitest';
import {
  canRevokeInvestorAccess,
  canViewAuditLog,
  canViewReport,
  canViewTransaction,
  canWrite,
  investorsWithAccess,
  scopeFor,
  visibleTransactions,
  type Session,
} from '@/lib/access/scope';
import type { MonitoringReport } from '@/lib/domain/types';
import { INVESTEES, INVESTORS, REPORTS, TRANSACTIONS } from '@/lib/seed/sample-data';

const ALL = Object.values(TRANSACTIONS);

const prudentSession: Session = { userId: 'u-prudent', role: 'prudent', partyId: null };
const investorASession: Session = { userId: 'u-inv-a', role: 'investor', partyId: INVESTORS.investorA.id };
const investorBSession: Session = { userId: 'u-inv-b', role: 'investor', partyId: INVESTORS.investorB.id };
const alphaSession: Session = { userId: 'u-alpha', role: 'investee', partyId: INVESTEES.alpha.id };
const meridianSession: Session = { userId: 'u-meridian', role: 'investee', partyId: INVESTEES.meridian.id };

const prudent = scopeFor(prudentSession);
const investorA = scopeFor(investorASession);
const investorB = scopeFor(investorBSession);
const alpha = scopeFor(alphaSession);
const meridian = scopeFor(meridianSession);

const ids = (scope: ReturnType<typeof scopeFor>) => visibleTransactions(scope, ALL).map((t) => t.id).sort();

describe('scopeFor', () => {
  it('maps each role to its scope kind', () => {
    expect(prudent.kind).toBe('prudent');
    expect(investorA).toEqual({ kind: 'investor', investorId: INVESTORS.investorA.id });
    expect(alpha).toEqual({ kind: 'investee', investeeId: INVESTEES.alpha.id });
  });

  it('refuses an investor or investee session with no party attached', () => {
    expect(() => scopeFor({ userId: 'x', role: 'investor', partyId: null })).toThrow();
    expect(() => scopeFor({ userId: 'x', role: 'investee', partyId: null })).toThrow();
  });
});

describe('transaction visibility', () => {
  it('Prudent sees every transaction', () => {
    expect(ids(prudent)).toEqual(ALL.map((t) => t.id).sort());
  });

  it('Investor A sees Alpha and Horizon only', () => {
    expect(ids(investorA)).toEqual([TRANSACTIONS.alpha.id, TRANSACTIONS.horizon.id].sort());
  });

  it('Investor B sees Meridian only', () => {
    expect(ids(investorB)).toEqual([TRANSACTIONS.meridian.id]);
  });

  it('Investor B cannot view an Investor A transaction even when asked directly', () => {
    expect(canViewTransaction(investorB, TRANSACTIONS.alpha)).toBe(false);
    expect(canViewTransaction(investorB, TRANSACTIONS.horizon)).toBe(false);
  });

  it('Alpha sees only its own transaction', () => {
    expect(ids(alpha)).toEqual([TRANSACTIONS.alpha.id]);
    expect(canViewTransaction(alpha, TRANSACTIONS.horizon)).toBe(false);
  });

  it('Meridian cannot see Alpha even though both are investees', () => {
    expect(canViewTransaction(meridian, TRANSACTIONS.alpha)).toBe(false);
  });

  it('visibleTransactions never returns a row canViewTransaction would deny', () => {
    for (const scope of [prudent, investorA, investorB, alpha, meridian]) {
      for (const t of visibleTransactions(scope, ALL)) {
        expect(canViewTransaction(scope, t)).toBe(true);
      }
    }
  });
});

describe('report visibility (draft vs published)', () => {
  const alphaPublished = REPORTS.find((r) => r.id === 'rpt-alpha-1') as MonitoringReport;
  const alphaDraft = REPORTS.find((r) => r.id === 'rpt-alpha-2-draft') as MonitoringReport;
  const alphaVerified: MonitoringReport = { ...alphaDraft, id: 'rpt-alpha-verified', status: 'verified' };

  it('Prudent can view reports in any status', () => {
    expect(canViewReport(prudent, alphaDraft, TRANSACTIONS.alpha)).toBe(true);
    expect(canViewReport(prudent, alphaVerified, TRANSACTIONS.alpha)).toBe(true);
    expect(canViewReport(prudent, alphaPublished, TRANSACTIONS.alpha)).toBe(true);
  });

  it('Investor A sees the published Alpha report but not the draft or verified-only ones', () => {
    expect(canViewReport(investorA, alphaPublished, TRANSACTIONS.alpha)).toBe(true);
    expect(canViewReport(investorA, alphaDraft, TRANSACTIONS.alpha)).toBe(false);
    expect(canViewReport(investorA, alphaVerified, TRANSACTIONS.alpha)).toBe(false);
  });

  it('Alpha (the owner) also only sees published reports', () => {
    expect(canViewReport(alpha, alphaPublished, TRANSACTIONS.alpha)).toBe(true);
    expect(canViewReport(alpha, alphaDraft, TRANSACTIONS.alpha)).toBe(false);
  });

  it('a published report is still hidden if the transaction itself is out of scope', () => {
    expect(canViewReport(investorB, alphaPublished, TRANSACTIONS.alpha)).toBe(false);
    expect(canViewReport(meridian, alphaPublished, TRANSACTIONS.alpha)).toBe(false);
  });

  it('a report that does not belong to the supplied transaction is denied for everyone', () => {
    const mismatched = { ...alphaPublished, transactionId: TRANSACTIONS.meridian.id };
    expect(canViewReport(prudent, mismatched, TRANSACTIONS.alpha)).toBe(false);
    expect(canViewReport(investorA, mismatched, TRANSACTIONS.alpha)).toBe(false);
  });
});

describe('write permissions', () => {
  it('only Prudent can write', () => {
    expect(canWrite(prudent)).toBe(true);
    expect(canWrite(investorA)).toBe(false);
    expect(canWrite(alpha)).toBe(false);
  });

  it("an investee cannot revoke an investor's access; only Prudent can change assignments", () => {
    expect(canRevokeInvestorAccess(alpha)).toBe(false);
    expect(canRevokeInvestorAccess(investorA)).toBe(false);
    expect(canRevokeInvestorAccess(prudent)).toBe(true);
  });

  it('only Prudent can read the audit log', () => {
    expect(canViewAuditLog(prudent)).toBe(true);
    expect(canViewAuditLog(investorA)).toBe(false);
    expect(canViewAuditLog(alpha)).toBe(false);
  });
});

describe('investorsWithAccess (investee portal: "who can see my records")', () => {
  it('Alpha sees that Investor A has access', () => {
    expect(investorsWithAccess(alpha, ALL)).toEqual([INVESTORS.investorA.id]);
  });

  it('Meridian sees Investor B', () => {
    expect(investorsWithAccess(meridian, ALL)).toEqual([INVESTORS.investorB.id]);
  });

  it('lists each investor once even across several transactions', () => {
    const second = { ...TRANSACTIONS.alpha, id: 'txn-alpha-2' };
    expect(investorsWithAccess(alpha, [...ALL, second])).toEqual([INVESTORS.investorA.id]);
  });

  it('is empty for an investee with no transactions', () => {
    const nobody = scopeFor({ userId: 'u', role: 'investee', partyId: 'ivt-nobody' });
    expect(investorsWithAccess(nobody, ALL)).toEqual([]);
  });
});
