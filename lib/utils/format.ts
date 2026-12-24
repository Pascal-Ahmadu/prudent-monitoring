/** Display formatters shared by every portal. Money formatting lives in ./money. */

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
  timeZoneName: 'short',
});
const numberFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** ISO date or timestamp → "23 Dec 2026". */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Not set';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(d.getTime()) ? iso : dateFmt.format(d);
}

/** ISO timestamp → "23 Dec 2026, 12:00 UTC". */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not set';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : dateTimeFmt.format(d);
}

/** Fraction → "20%" or "-4.3%". */
export function formatPercent(fraction: number | null | undefined, digits = 1): string {
  if (fraction === null || fraction === undefined) return 'Not available';
  const pct = fraction * 100;
  const rounded = Number(pct.toFixed(digits));
  return `${rounded}%`;
}

export function formatVolume(volume: number | null | undefined, unit: string): string {
  if (volume === null || volume === undefined) return 'Not available';
  return `${numberFmt.format(volume)} ${unit}`;
}

export function formatNumber(n: number | null | undefined): string {
  return n === null || n === undefined ? 'Not available' : numberFmt.format(n);
}

/** Hours between two ISO timestamps, rounded. */
export function hoursBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 3_600_000);
}

export const COMMODITY_LABEL: Record<string, string> = {
  sesame: 'Sesame',
  soybeans: 'Soybeans',
  lithium: 'Lithium (spodumene)',
};

export const RULE_LABEL: Record<string, string> = {
  procurement_shortfall: 'Procurement shortfall',
  milestone_overdue: 'Milestone overdue',
  adverse_price_move: 'Adverse price move',
  stale_market_data: 'Stale market data',
};

export const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** Bytes → "1.2 MB" or "640 KB". */
export const formatBytes = (n: number): string => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
