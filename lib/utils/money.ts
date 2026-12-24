import type { Kobo } from '@/lib/domain/types';

export const KOBO_PER_NAIRA = 100;

/** Converts a naira amount to integer kobo, rounding half-up at the kobo and tolerating float noise. */
export function nairaToKobo(naira: number): Kobo {
  if (!Number.isFinite(naira) || naira < 0) {
    throw new RangeError(`Invalid naira amount: ${naira}`);
  }
  return Math.round(Number((naira * KOBO_PER_NAIRA).toFixed(6)));
}

export function koboToNaira(kobo: Kobo): number {
  return kobo / KOBO_PER_NAIRA;
}

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const withKobo = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Full ₦ amount with grouping. Decimals only when there are kobo. */
export function formatNaira(kobo: Kobo): string {
  const sign = kobo < 0 ? '-' : '';
  const abs = Math.abs(kobo);
  const naira = abs / KOBO_PER_NAIRA;
  const text = abs % KOBO_PER_NAIRA === 0 ? whole.format(naira) : withKobo.format(naira);
  return `${sign}₦${text}`;
}

/**
 * Abbreviated ₦ amount for tiles: ₦950, ₦250k, ₦125.5m, ₦1.15m, ₦1.5bn. Keeps two
 * decimals when they carry information, so a reader can reproduce a percentage from
 * the figures shown (₦1.15m projected, not ₦1.1m).
 */
export function formatNairaCompact(kobo: Kobo): string {
  const sign = kobo < 0 ? '-' : '';
  const naira = Math.abs(kobo) / KOBO_PER_NAIRA;
  const units: [number, string][] = [
    [1_000_000_000, 'bn'],
    [1_000_000, 'm'],
    [1_000, 'k'],
  ];
  for (const [size, suffix] of units) {
    if (naira >= size) {
      const value = Number((naira / size).toFixed(2));
      return `${sign}₦${value}${suffix}`;
    }
  }
  return formatNaira(kobo);
}

/** Kobo → naira millions, for chart axes. */
export const koboToMillions = (kobo: Kobo): number => kobo / 100 / 1_000_000;

/** Kobo → naira thousands, for per-unit price charts. */
export const koboToThousands = (kobo: Kobo): number => kobo / 100 / 1000;

/** "₦12m" style label for a value already in millions. */
export const millionsLabel = (v: number): string => `₦${v.toFixed(0)}m`;
