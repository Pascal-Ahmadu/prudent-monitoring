import Link from 'next/link';
import { AdjustmentsHorizontalIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { COMMODITY_LABEL } from '@/lib/utils/format';

export interface TransactionFilters {
  q: string;
  commodity: string;
  alerts: 'all' | 'open';
}

const COMMODITIES = Object.entries(COMMODITY_LABEL);

/**
 * Filters bar. Desktop spec: active-filter chips (brand-50, brand-700, x
 * icon, 40px), a "More filters" secondary button and a 320px search on the
 * right. Mobile spec: a column with 12px gaps: full-width 44px search first,
 * a full-width 40px "Filters" button, then the applied filters as 24px pills
 * (brand-50, radius 16, 14px medium brand-700, 12px x in brand-500).
 * Everything is a plain GET form so the URL is the state.
 */
export function FiltersBar({ filters, basePath }: { filters: TransactionFilters; basePath: string }) {
  const chips: { label: string; href: string }[] = [];
  if (filters.commodity) chips.push({ label: COMMODITY_LABEL[filters.commodity] ?? filters.commodity, href: buildHref(basePath, { ...filters, commodity: '' }) });
  if (filters.alerts === 'open') chips.push({ label: 'Open alerts', href: buildHref(basePath, { ...filters, alerts: 'all' }) });

  const search = (
    <form method="get" action={basePath} role="search" className="w-full sm:w-[320px]">
      <input type="hidden" name="commodity" value={filters.commodity} />
      <input type="hidden" name="alerts" value={filters.alerts} />
      <label className="relative block">
        <span className="sr-only">Search transactions</span>
        <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={filters.q}
          placeholder="Search"
          className="h-11 w-full rounded-lg border border-neutral-300 bg-white py-2.5 pl-11 pr-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100"
        />
      </label>
    </form>
  );

  const moreFilters = (
    <details className="relative w-full sm:w-auto">
      <summary className="flex h-10 w-full cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 sm:inline-flex sm:w-auto [&::-webkit-details-marker]:hidden">
        <AdjustmentsHorizontalIcon className="h-5 w-5 text-neutral-700" aria-hidden />
        <span className="sm:hidden">Filters</span>
        <span className="hidden sm:inline">More filters</span>
      </summary>
      <form method="get" action={basePath} className="absolute left-0 top-12 z-20 flex w-full flex-col gap-4 rounded-lg border border-neutral-200 bg-white p-4 shadow-lg sm:w-72">
        <input type="hidden" name="q" value={filters.q} />
        <label className="flex flex-col gap-1.5 text-sm font-medium text-neutral-700">
          Commodity
          <select name="commodity" defaultValue={filters.commodity} className="h-10 rounded-lg border border-neutral-300 px-3 text-sm font-normal text-neutral-900 shadow-xs">
            <option value="">All commodities</option>
            {COMMODITIES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-neutral-700">
          Alerts
          <select name="alerts" defaultValue={filters.alerts} className="h-10 rounded-lg border border-neutral-300 px-3 text-sm font-normal text-neutral-900 shadow-xs">
            <option value="all">All transactions</option>
            <option value="open">With open alerts</option>
          </select>
        </label>
        <button type="submit" className="h-10 rounded-lg border border-brand-600 bg-brand-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-brand-700">
          Apply
        </button>
      </form>
    </details>
  );

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
      {/* Mobile order: search, Filters, pills. Desktop order: chips + More filters, search right. */}
      <div className="order-1 sm:order-3 sm:ml-auto">{search}</div>

      <div className="order-2 flex w-full flex-col gap-3 sm:order-1 sm:w-auto sm:flex-1 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="hidden flex-wrap items-center gap-3 sm:flex">
          {chips.map((chip) => (
            <Link
              key={chip.label}
              href={chip.href}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-brand-50 bg-brand-50 px-4 text-sm font-semibold text-brand-700 shadow-xs hover:bg-brand-100"
            >
              {chip.label}
              <XMarkIcon className="h-5 w-5" aria-hidden />
              <span className="sr-only">(remove filter)</span>
            </Link>
          ))}
        </div>
        {moreFilters}
      </div>

      {chips.length > 0 ? (
        <div className="order-3 flex flex-wrap items-center gap-3 sm:hidden">
          {chips.map((chip) => (
            <Link
              key={chip.label}
              href={chip.href}
              className="inline-flex h-6 items-center gap-1 rounded-2xl bg-brand-50 py-0.5 pl-2.5 pr-2 text-sm font-medium text-brand-700"
            >
              {chip.label}
              <XMarkIcon className="h-3 w-3 text-brand-500" aria-hidden />
              <span className="sr-only">(remove filter)</span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function buildHref(basePath: string, f: Partial<TransactionFilters> & { page?: number }): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.commodity) p.set('commodity', f.commodity);
  if (f.alerts && f.alerts !== 'all') p.set('alerts', f.alerts);
  if (f.page && f.page > 1) p.set('page', String(f.page));
  const qs = p.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
