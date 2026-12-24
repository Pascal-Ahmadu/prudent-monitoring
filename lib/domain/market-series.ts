/**
 * Market-price history derived from stored snapshots and FX rates: one point
 * per month per commodity in home currency (kobo), plus latest-vs-previous
 * figures for stat cards. Pure; feeds the dashboard price chart.
 */

import type { CommodityCode, FxRate, Kobo, PriceSnapshot } from './types';
import { KOBO_PER_NAIRA } from '@/lib/utils/money';

export const COMMODITIES: readonly CommodityCode[] = ['sesame', 'soybeans', 'lithium'];

/** ['2026-07', …, '2026-12'] for count = 6 ending at the month of `nowIso`. */
export function monthsEndingAt(nowIso: string, count: number): string[] {
  const year = Number(nowIso.slice(0, 4));
  const month = Number(nowIso.slice(5, 7));
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

/** Latest rate for base→quote fetched at or before `atIso`; falls back to the earliest available. */
function rateAt(fxRates: FxRate[], base: string, quote: string, atIso: string): number | null {
  if (base === quote) return 1;
  const pair = fxRates.filter((r) => r.base === base && r.quote === quote).sort((a, b) => (a.fetchedAt < b.fetchedAt ? -1 : 1));
  if (pair.length === 0) return null;
  const before = pair.filter((r) => r.fetchedAt <= atIso);
  return (before.length > 0 ? before[before.length - 1] : pair[0]).rate;
}

export function toHomeKobo(snapshot: PriceSnapshot, fxRates: FxRate[], homeCurrency = 'NGN'): Kobo | null {
  const rate = rateAt(fxRates, snapshot.currency, homeCurrency, snapshot.fetchedAt);
  return rate === null ? null : Math.round(snapshot.pricePerUnit * rate * KOBO_PER_NAIRA);
}

/** For each commodity, the last snapshot in each month converted to kobo, or null when no snapshot exists. */
export function monthlyPriceSeries(
  snapshots: PriceSnapshot[],
  fxRates: FxRate[],
  months: readonly string[],
  homeCurrency = 'NGN',
): Record<CommodityCode, (Kobo | null)[]> {
  const out = { sesame: [], soybeans: [], lithium: [] } as Record<CommodityCode, (Kobo | null)[]>;
  for (const commodity of COMMODITIES) {
    const own = snapshots.filter((s) => s.commodity === commodity).sort((a, b) => (a.fetchedAt < b.fetchedAt ? -1 : 1));
    for (const month of months) {
      const inMonth = own.filter((s) => s.fetchedAt.slice(0, 7) === month);
      const last = inMonth[inMonth.length - 1];
      out[commodity].push(last ? toHomeKobo(last, fxRates, homeCurrency) : null);
    }
  }
  return out;
}

export interface LatestPrice {
  commodity: CommodityCode;
  latestKobo: Kobo | null;
  previousKobo: Kobo | null;
  /** Fraction change from previous to latest, or null. */
  change: number | null;
  fetchedAt: string | null;
  isSimulated: boolean;
}

/** Latest and previous distinct snapshot per commodity, for stat cards. */
export function latestPrices(snapshots: PriceSnapshot[], fxRates: FxRate[], homeCurrency = 'NGN'): LatestPrice[] {
  return COMMODITIES.map((commodity) => {
    const own = snapshots.filter((s) => s.commodity === commodity).sort((a, b) => (a.fetchedAt < b.fetchedAt ? -1 : 1));
    const latest = own[own.length - 1];
    const previous = own[own.length - 2];
    const latestKobo = latest ? toHomeKobo(latest, fxRates, homeCurrency) : null;
    const previousKobo = previous ? toHomeKobo(previous, fxRates, homeCurrency) : null;
    const change = latestKobo !== null && previousKobo !== null && previousKobo > 0 ? (latestKobo - previousKobo) / previousKobo : null;
    return { commodity, latestKobo, previousKobo, change, fetchedAt: latest?.fetchedAt ?? null, isSimulated: latest?.isSimulated ?? false };
  });
}
