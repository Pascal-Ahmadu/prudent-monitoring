/**
 * Server-side sorting for list tables. Pages give each row `sortValues` keyed
 * by column, call `applySort` with the request's search params before paging,
 * and the column headers (SortHeader) drive `sort` / `dir` in the URL.
 */

export type SortValue = string | number | null | undefined;

export interface Sortable {
  sortValues?: Record<string, SortValue>;
}

export interface SortState {
  key: string | null;
  dir: 'asc' | 'desc';
}

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function readSort(sp: Search): SortState {
  const key = first(sp.sort) || null;
  return { key, dir: first(sp.dir) === 'desc' ? 'desc' : 'asc' };
}

function compare(a: SortValue, b: SortValue): number {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1; // empties last, whichever direction
  if (bEmpty) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
}

/** Stable sort by the requested column; rows without that value go last. Untouched when no sort is requested. */
export function applySort<T extends Sortable>(rows: T[], sp: Search): T[] {
  const { key, dir } = readSort(sp);
  if (!key) return rows;
  const sign = dir === 'desc' ? -1 : 1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((x, y) => {
      const c = compare(x.row.sortValues?.[key], y.row.sortValues?.[key]);
      // Empties stay last regardless of direction; everything else flips.
      const xEmpty = x.row.sortValues?.[key] === null || x.row.sortValues?.[key] === undefined || x.row.sortValues?.[key] === '';
      const yEmpty = y.row.sortValues?.[key] === null || y.row.sortValues?.[key] === undefined || y.row.sortValues?.[key] === '';
      if (xEmpty !== yEmpty) return c;
      return c * sign || x.index - y.index;
    })
    .map((x) => x.row);
}
