/**
 * Investor-portfolio aggregates. Pure; derived from transactions and repayments,
 * never stored.
 */

import { outstandingPrincipalKobo, totalRepaidKobo } from './transactions';
import type { Kobo, Repayment, Transaction } from './types';

export interface PortfolioSummary {
  transactionCount: number;
  totalDeployedKobo: Kobo;
  totalRepaidKobo: Kobo;
  totalExposureKobo: Kobo;
}

export function portfolioSummary(transactions: Transaction[], repayments: Repayment[]): PortfolioSummary {
  let totalDeployedKobo = 0;
  let totalRepaid = 0;
  let totalExposureKobo = 0;
  for (const t of transactions) {
    totalDeployedKobo += t.capitalDeployedKobo;
    totalRepaid += totalRepaidKobo(t, repayments);
    totalExposureKobo += outstandingPrincipalKobo(t, repayments);
  }
  return {
    transactionCount: transactions.length,
    totalDeployedKobo,
    totalRepaidKobo: totalRepaid,
    totalExposureKobo,
  };
}
