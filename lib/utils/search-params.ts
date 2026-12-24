/**
 * Reading Next.js `searchParams` safely. Every list page parses the URL the
 * same way, so the helpers live here rather than in each page.
 */

export type Search = Record<string, string | string[] | undefined>;

/** First value of a param, or ''. */
export const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) ?? '';

/** Every value of a repeated or comma-joined param, trimmed, empties dropped. */
export const many = (v: string | string[] | undefined): string[] =>
  (Array.isArray(v) ? v : v ? [v] : [])
    .flatMap((x) => x.split(','))
    .map((x) => x.trim())
    .filter(Boolean);

/** YYYY-MM-DD or ''. */
export const isoDate = (v: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

/** A page number ≥ 1. */
export const pageNumber = (v: string | string[] | undefined): number => Math.max(1, Number.parseInt(first(v) || '1', 10) || 1);

/** Keeps only members of an allowed set (for enum-like multi filters). */
export const onlyKnown = <T extends string>(values: string[], allowed: readonly T[]): T[] => values.filter((x): x is T => (allowed as readonly string[]).includes(x));

/** Search params → URLSearchParams-compatible object from a Request URL (multi-valued keys become arrays). */
export function searchFromUrl(url: URL): Search {
  const sp: Search = {};
  for (const key of new Set(url.searchParams.keys())) {
    const all = url.searchParams.getAll(key);
    sp[key] = all.length > 1 ? all : all[0];
  }
  return sp;
}
