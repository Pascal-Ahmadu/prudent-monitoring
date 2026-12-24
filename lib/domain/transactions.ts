/**
 * Per-transaction calculations. Pure functions over domain types; no I/O.
 * Money is integer kobo throughout. Ratios are fractions (0.2 = 20%).
 */

import type { Kobo, MonitoringReport, Repayment, Transaction } from './types';

/** Capital deployed minus all repayments recorded against this transaction. */
export function outstandingPrincipalKobo(transaction: Transaction, repayments: Repayment[]): Kobo {
  const repaid = totalRepaidKobo(transaction, repayments);
  if (repaid > transaction.capitalDeployedKobo) {
    throw new RangeError(
      `Repayments (${repaid}) exceed capital deployed (${transaction.capitalDeployedKobo}) on ${transaction.id}`,
    );
  }
  return transaction.capitalDeployedKobo - repaid;
}

export function totalRepaidKobo(transaction: Transaction, repayments: Repayment[]): Kobo {
  return repayments
    .filter((r) => r.transactionId === transaction.id)
    .reduce((sum, r) => sum + r.amountKobo, 0);
}

/**
 * The volume Prudent has verified, taken only from PUBLISHED reports.
 * The most recently published report that recorded a volume wins.
 * Drafts and verified-but-unpublished reports never count.
 */
export function verifiedActualVolume(reports: MonitoringReport[]): number | null {
  const candidates = reports
    .filter((r) => r.status === 'published' && r.publishedAt !== null && r.verifiedActualVolume !== null)
    .sort((a, b) => (a.publishedAt! < b.publishedAt! ? 1 : a.publishedAt! > b.publishedAt! ? -1 : 0));
  return candidates.length > 0 ? candidates[0].verifiedActualVolume : null;
}

/** (expected − actual) / expected. Positive means shortfall, negative means over-delivery. */
export function procurementDeviation(expectedVolume: number, actualVolume: number | null): number | null {
  if (!(expectedVolume > 0)) {
    throw new RangeError(`Expected volume must be positive, got ${expectedVolume}`);
  }
  if (actualVolume === null) return null;
  return (expectedVolume - actualVolume) / expectedVolume;
}

/** (projected selling price − procurement price) / procurement price. */
export function estimatedGrossMargin(transaction: Transaction): number {
  const buy = transaction.procurementPricePerUnitKobo;
  if (!(buy > 0)) {
    throw new RangeError(`Procurement price must be positive, got ${buy}`);
  }
  return (transaction.projectedSellingPricePerUnitKobo - buy) / buy;
}

/** (market − projected) / projected. Negative means the market is below plan. Units must match. */
export function priceExposure(projectedSellingPrice: number, marketPrice: number | null): number | null {
  if (!(projectedSellingPrice > 0)) {
    throw new RangeError(`Projected selling price must be positive, got ${projectedSellingPrice}`);
  }
  if (marketPrice === null) return null;
  return (marketPrice - projectedSellingPrice) / projectedSellingPrice;
}

/** Verified volume × market price per unit, rounded to whole kobo. */
export function marketValueOfStockKobo(volume: number | null, marketPricePerUnitKobo: Kobo | null): Kobo | null {
  if (volume === null || marketPricePerUnitKobo === null) return null;
  return Math.round(volume * marketPricePerUnitKobo);
}
