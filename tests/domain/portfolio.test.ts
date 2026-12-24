import { describe, expect, it } from 'vitest';
import { portfolioSummary } from '@/lib/domain/portfolio';
import { INVESTORS, REPAYMENTS, TRANSACTIONS } from '@/lib/seed/sample-data';

const all = Object.values(TRANSACTIONS);
const forInvestor = (investorId: string) => all.filter((t) => t.investorId === investorId);

const M = 1_000_000 * 100; // ₦1m in kobo

describe('portfolioSummary', () => {
  it('Investor A: deployed 150m, repaid 20m, outstanding exposure 130m across 2 transactions', () => {
    const s = portfolioSummary(forInvestor(INVESTORS.investorA.id), REPAYMENTS);
    expect(s).toEqual({
      transactionCount: 2,
      totalDeployedKobo: 150 * M,
      totalRepaidKobo: 20 * M,
      totalExposureKobo: 130 * M,
    });
  });

  it('Investor B: deployed 60m, repaid 10m, outstanding exposure 50m across 1 transaction', () => {
    const s = portfolioSummary(forInvestor(INVESTORS.investorB.id), REPAYMENTS);
    expect(s).toEqual({
      transactionCount: 1,
      totalDeployedKobo: 60 * M,
      totalRepaidKobo: 10 * M,
      totalExposureKobo: 50 * M,
    });
  });

  it('exposure updates immediately when a repayment is added (workflow step 8)', () => {
    const before = portfolioSummary(forInvestor(INVESTORS.investorA.id), REPAYMENTS);
    const after = portfolioSummary(forInvestor(INVESTORS.investorA.id), [
      ...REPAYMENTS,
      {
        id: 'rep-horizon-1',
        transactionId: TRANSACTIONS.horizon.id,
        amountKobo: 10 * M,
        paidAt: '2026-12-23T00:00:00Z',
      },
    ]);
    expect(before.totalExposureKobo - after.totalExposureKobo).toBe(10 * M);
    expect(after.totalRepaidKobo).toBe(30 * M);
    expect(after.totalDeployedKobo).toBe(before.totalDeployedKobo);
  });

  it('only counts repayments that belong to the given transactions', () => {
    // Investor B's portfolio must not absorb Alpha's ₦20m repayment.
    const s = portfolioSummary(forInvestor(INVESTORS.investorB.id), REPAYMENTS);
    expect(s.totalRepaidKobo).toBe(10 * M);
  });

  it('returns zeros for an empty portfolio', () => {
    expect(portfolioSummary([], REPAYMENTS)).toEqual({
      transactionCount: 0,
      totalDeployedKobo: 0,
      totalRepaidKobo: 0,
      totalExposureKobo: 0,
    });
  });

  it('deployed always equals repaid plus exposure', () => {
    for (const investorId of [INVESTORS.investorA.id, INVESTORS.investorB.id]) {
      const s = portfolioSummary(forInvestor(investorId), REPAYMENTS);
      expect(s.totalRepaidKobo + s.totalExposureKobo).toBe(s.totalDeployedKobo);
    }
  });
});
