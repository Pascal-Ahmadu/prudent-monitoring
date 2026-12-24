import Link from 'next/link';
import { AdjustmentsHorizontalIcon, CalendarIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { COMMODITY_LABEL, formatDate } from '@/lib/utils/format';

export type ListView = 'transactions' | 'reports' | 'repayments';

export interface ListQuery {
  view: ListView;
  q: string;
  from: string;
  to: string;
  commodity: string;
  alerts: 'all' | 'open';
  page: number;
}

export const DEFAULT_QUERY: ListQuery = { view: 'transactions', q: '', from: '', to: '', commodity: '', alerts: 'all', page: 1 };

const COMMODITIES = Object.entries(COMMODITY_LABEL);

/** URL for a query; defaults are omitted so the canonical list is a clean path. */
export function listHref(basePath: string, q: Partial<ListQuery>): string {
  const full = { ...DEFAULT_QUERY, ...q };
  const p = new URLSearchParams();
  if (full.view !== 'transactions') p.set('view', full.view);
  if (full.q) p.set('q', full.q);
  if (full.from) p.set('from', full.from);
  if (full.to) p.set('to', full.to);
  if (full.commodity) p.set('commodity', full.commodity);
  if (full.alerts !== 'all') p.set('alerts', full.alerts);
  if (full.page > 1) p.set('page', String(full.page));
  const qs = p.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Hidden inputs that carry every other query value through a GET form. */
function Carry({ query, except }: { query: ListQuery; except: (keyof ListQuery)[] }) {
  const entries: [keyof ListQuery, string][] = [
    ['view', query.view === 'transactions' ? '' : query.view],
    ['q', query.q],
    ['from', query.from],
    ['to', query.to],
    ['commodity', query.commodity],
    ['alerts', query.alerts === 'all' ? '' : query.alerts],
  ];
  return (
    <>
      {entries
        .filter(([k, v]) => v && !except.includes(k))
        .map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
    </>
  );
}

/**
 * "Search and filters" row per spec: a 400px search input (44px, neutral-300
 * border, 20px neutral-500 icon, text md placeholder) on the left; on the
 * right a 240px date-range button (calendar icon, text sm semibold
 * neutral-700) and a 103px "Filters" button, both 40px secondary buttons
 * with 12px between them. Everything is a GET form so the URL is the state.
 * Active filters show as removable chips underneath.
 */
export function SearchAndFilters({ query, basePath, searchPlaceholder }: { query: ListQuery; basePath: string; searchPlaceholder: string }) {
  const chips: { label: string; href: string }[] = [];
  if (query.from || query.to) {
    chips.push({ label: rangeLabel(query.from, query.to), href: listHref(basePath, { ...query, from: '', to: '', page: 1 }) });
  }
  if (query.commodity) chips.push({ label: COMMODITY_LABEL[query.commodity] ?? query.commodity, href: listHref(basePath, { ...query, commodity: '', page: 1 }) });
  if (query.alerts === 'open') chips.push({ label: 'Open alerts', href: listHref(basePath, { ...query, alerts: 'all', page: 1 }) });
  if (query.q) chips.push({ label: `“${query.q}”`, href: listHref(basePath, { ...query, q: '', page: 1 }) });

  const secondaryBtn =
    'inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 [&::-webkit-details-marker]:hidden';
  const field = 'h-10 rounded-lg border border-neutral-300 px-3 text-sm font-normal text-neutral-900 shadow-xs';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <form method="get" action={basePath} role="search" className="w-full sm:w-[400px]">
          <Carry query={query} except={['q']} />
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
          <details className="relative">
            <summary className={`${secondaryBtn} w-full justify-start sm:w-[240px]`}>
              <CalendarIcon className="h-5 w-5 text-neutral-700" aria-hidden />
              <span className="truncate">{query.from || query.to ? rangeLabel(query.from, query.to) : 'Select date range'}</span>
            </summary>
            <form method="get" action={basePath} className="absolute right-0 top-12 z-20 flex w-72 flex-col gap-4 rounded-lg border border-neutral-200 bg-white p-4 shadow-lg">
              <Carry query={query} except={['from', 'to']} />
              <label className="flex flex-col gap-1.5 text-sm font-medium text-neutral-700">
                From
                <input type="date" name="from" defaultValue={query.from} className={field} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-neutral-700">
                To
                <input type="date" name="to" defaultValue={query.to} className={field} />
              </label>
              <button type="submit" className="h-10 rounded-lg border border-brand-600 bg-brand-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-brand-700">
                Apply
              </button>
            </form>
          </details>

          <details className="relative">
            <summary className={secondaryBtn}>
              <AdjustmentsHorizontalIcon className="h-5 w-5 text-neutral-700" aria-hidden />
              Filters
            </summary>
            <form method="get" action={basePath} className="absolute right-0 top-12 z-20 flex w-72 flex-col gap-4 rounded-lg border border-neutral-200 bg-white p-4 shadow-lg">
              <Carry query={query} except={['commodity', 'alerts']} />
              <label className="flex flex-col gap-1.5 text-sm font-medium text-neutral-700">
                Commodity
                <select name="commodity" defaultValue={query.commodity} className={field}>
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
                <select name="alerts" defaultValue={query.alerts} className={field}>
                  <option value="all">All transactions</option>
                  <option value="open">With open alerts</option>
                </select>
              </label>
              <button type="submit" className="h-10 rounded-lg border border-brand-600 bg-brand-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-brand-700">
                Apply
              </button>
            </form>
          </details>
        </div>
      </div>

      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          {chips.map((chip) => (
            <Link key={chip.label} href={chip.href} className="inline-flex h-6 items-center gap-1 rounded-2xl bg-brand-50 py-0.5 pl-2.5 pr-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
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

function rangeLabel(from: string, to: string): string {
  if (from && to) return `${formatDate(from)} – ${formatDate(to)}`;
  if (from) return `From ${formatDate(from)}`;
  return `Until ${formatDate(to)}`;
}
