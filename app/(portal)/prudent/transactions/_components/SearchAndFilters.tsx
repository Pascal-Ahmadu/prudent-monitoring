import Link from 'next/link';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { FilterPanel, type FilterGroup } from '@/components/portal/FilterPanel';
import { DateRangeButton } from '@/components/ui/date-range';
import { carried, type ListQuery } from '../_lib/query';

export type { ListQuery, ListView } from '../_lib/query';
export { DEFAULT_QUERY, listHref } from '../_lib/query';

export interface Chip {
  label: string;
  href: string;
}

/**
 * "Search and filters" row per spec: a 400px search input on the left; on
 * the right the 240px date-range button and the CRM-style Filters panel
 * (multi-select parties and commodities, alert state, capital range). The
 * applied filters show as removable chips underneath. Everything is a GET
 * form so the URL is the state.
 */
export function SearchAndFilters({
  query,
  basePath,
  searchPlaceholder,
  groups,
  chips,
  clearHref,
}: {
  query: ListQuery;
  basePath: string;
  searchPlaceholder: string;
  groups: FilterGroup[];
  chips: Chip[];
  clearHref: string;
}) {
  const searchHidden = carried(query, ['q', 'page']);
  const dateHidden = carried(query, ['from', 'to', 'page']);
  const filterHidden = carried(query, ['investee', 'investor', 'commodity', 'alerts', 'min', 'max', 'page']);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <form method="get" action={basePath} role="search" className="w-full sm:w-[400px]">
          {Object.entries(searchHidden).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <label className="relative block">
            <span className="sr-only">{searchPlaceholder}</span>
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" aria-hidden />
            <input
              type="search"
              name="q"
              defaultValue={query.q}
              placeholder={searchPlaceholder}
              className="h-11 w-full rounded-lg border border-neutral-300 bg-white py-2.5 pl-11 pr-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
          </label>
        </form>

        <div className="flex items-center gap-3">
          <DateRangeButton action={basePath} from={query.from} to={query.to} hidden={dateHidden} className="w-full sm:w-[240px]" />
          <FilterPanel basePath={basePath} hidden={filterHidden} groups={groups} clearHref={clearHref} />
        </div>
      </div>

      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          {chips.map((chip) => (
            <Link key={chip.label + chip.href} href={chip.href} className="inline-flex h-6 items-center gap-1 rounded-2xl bg-brand-50 py-0.5 pl-2.5 pr-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
              {chip.label}
              <XMarkIcon className="h-3 w-3 text-brand-500" aria-hidden />
              <span className="sr-only">(remove filter)</span>
            </Link>
          ))}
          {chips.length > 1 ? (
            <Link href={clearHref} className="text-sm font-semibold text-neutral-600 hover:text-neutral-900">
              Clear all
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
