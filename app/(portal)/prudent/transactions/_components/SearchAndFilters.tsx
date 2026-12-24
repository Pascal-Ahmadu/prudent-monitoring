import { FilterPanel, type FilterGroup } from '@/components/portal/FilterPanel';
import { DateRangeButton } from '@/components/ui/date-range';
import { carried, type ListQuery } from '../_lib/query';
import { FilterChips, SearchBox, type Chip } from '@/components/portal/SearchBox';

export type { ListQuery, ListView } from '../_lib/query';
export { DEFAULT_QUERY, listHref } from '../_lib/query';

export type { Chip } from '@/components/portal/SearchBox';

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
        <SearchBox action={basePath} value={query.q} placeholder={searchPlaceholder} hidden={searchHidden} />

        <div className="flex items-center gap-3">
          <DateRangeButton action={basePath} from={query.from} to={query.to} hidden={dateHidden} className="w-full sm:w-[240px]" />
          <FilterPanel basePath={basePath} hidden={filterHidden} groups={groups} clearHref={clearHref} />
        </div>
      </div>

      <FilterChips chips={chips} clearHref={clearHref} />
    </div>
  );
}
