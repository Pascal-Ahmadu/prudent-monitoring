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

/** Abbreviated ₦ amount for tiles: ₦950, ₦250k, ₦125.5m, ₦1.5bn. */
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
      const value = Number((naira / size).toFixed(1));
      return `${sign}₦${value}${suffix}`;
    }
  }
  return formatNaira(kobo);
}
