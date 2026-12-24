import type { Metadata } from 'next';
import { ArrowDownTrayIcon } from '@heroicons/react/20/solid';
import { BanknotesIcon, DocumentTextIcon, TableCellsIcon } from '@heroicons/react/24/outline';
import type { TransactionView } from '@/lib/app/contract';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge, toneFor } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { FormMessage } from '@/components/ui/form-message';
import { Tabs } from '@/components/ui/tabs';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { COMMODITY_LABEL, formatDate, formatPercent, formatVolume, titleCase } from '@/lib/utils/format';
import { formatNaira, formatNairaCompact } from '@/lib/utils/money';
import { AddTransactionModal } from './_components/AddTransactionModal';
import { listHref, SearchAndFilters, type ListQuery, type ListView } from './_components/SearchAndFilters';

export const metadata: Metadata = { title: 'Transactions' };

const BASE = '/prudent/transactions';
const PAGE_SIZE = 10;
const VIEWS: ListView[] = ['transactions', 'reports', 'repayments'];

/** Status tabs inside each view (the header submenu switches the view itself). */
const TABS: Record<ListView, { key: string; label: string }[]> = {
  transactions: [
    { key: '', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'closed', label: 'Closed' },
    { key: 'alerts', label: 'With alerts' },
  ],
  reports: [
    { key: '', label: 'All' },
    { key: 'draft', label: 'Drafts' },
    { key: 'verified', label: 'Verified' },
    { key: 'published', label: 'Published' },
  ],
  repayments: [
    { key: '', label: 'All' },
    { key: 'month', label: 'This month' },
    { key: 'year', label: 'This year' },
  ],
};
const VIEW_TITLE: Record<ListView, string> = { transactions: 'Transactions', reports: 'Monitoring reports', repayments: 'Repayments' };

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const isoDate = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const txnPath = (id: string) => `/prudent/transactions/${id}`;

/** Inclusive day-range check on an ISO date or timestamp. */
const inRange = (iso: string, from: string, to: string) => {
  const day = iso.slice(0, 10);
  return (!from || day >= from) && (!to || day <= to);
};

/**
 * Prudent list page per the desktop list spec: page header (title, supporting
 * text, Download + Add transaction), 38px underline tabs, then a section with
 * the search-and-filters row and a table card. The header submenu picks the
 * view (transactions, monitoring reports, repayments); the tabs narrow it by
 * status. Filters, dates, search, tab and page live in the URL.
 */
export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await requireSession('prudent');
  const sp = await searchParams;
  const rawView = first(sp.view);
  const query: ListQuery = {
    view: VIEWS.includes(rawView as ListView) ? (rawView as ListView) : 'transactions',
    q: first(sp.q).trim(),
    from: isoDate(first(sp.from)),
    to: isoDate(first(sp.to)),
    commodity: first(sp.commodity),
    alerts: first(sp.alerts) === 'open' ? 'open' : 'all',
    tab: '',
    page: Math.max(1, Number.parseInt(first(sp.page) || '1', 10) || 1),
  };

  query.tab = TABS[query.view].some((t) => t.key === first(sp.tab)) ? first(sp.tab) : '';

  const { app, store } = await getServices();
  const [views, investees, investors] = await Promise.all([app.listTransactions(session), store.investees.all(), store.investors.all()]);
  const createdId = first(sp.created);

  // Transaction-level filters apply to every view; the date range applies to each view's own date.
  const q = query.q.toLowerCase();
  const matchesTransaction = (v: TransactionView) => {
    if (query.commodity && v.transaction.commodity !== query.commodity) return false;
    if (query.alerts === 'open' && !v.alerts.some((a) => a.status !== 'resolved')) return false;
    if (q && !`${v.investee.name} ${v.investor.name} ${v.transaction.sector} ${v.transaction.commodity}`.toLowerCase().includes(q)) return false;
    return true;
  };
  const scoped = views.filter(matchesTransaction);

  const built = buildView(query, scoped);
  const pageCount = Math.max(1, Math.ceil(built.rows.length / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  const rows = applySort(built.rows, sp).slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  // Tab counts respect the other filters, so each tab says how many rows it would show.
  const tabCount = (key: string) => buildView({ ...query, tab: key }, scoped).rows.length;

  return (
    <>
      {/* Header section: page header + tabs, 24px apart */}
      <Container>
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">{VIEW_TITLE[query.view]}</h1>
              <p className="text-base text-neutral-600">{built.subtitle}</p>
            </div>
            <div className="flex items-center gap-3">
              <ButtonLink href="/prudent/export" variant="secondary" size="md">
                <ArrowDownTrayIcon className="h-5 w-5 text-neutral-700" aria-hidden />
                Download
              </ButtonLink>
              <AddTransactionModal investees={investees.map((i) => ({ value: i.id, label: i.name }))} investors={investors.map((i) => ({ value: i.id, label: i.name }))} />
            </div>
          </div>
          <Tabs
            label={`${VIEW_TITLE[query.view]} status`}
            items={TABS[query.view].map((t) => ({
              href: listHref(BASE, { ...query, tab: t.key, page: 1 }),
              label: t.label,
              active: query.tab === t.key,
              count: tabCount(t.key),
            }))}
          />
        </div>
      </Container>

      {/* Section: search and filters + table card, 24px apart */}
      <Container>
        <div className="flex flex-col gap-6">
          {createdId && views.some((v) => v.transaction.id === createdId) ? (
            <FormMessage tone="success" message={`Transaction for ${views.find((v) => v.transaction.id === createdId)?.investee.name} added. Monitoring starts now.`} />
          ) : null}
          <SearchAndFilters query={query} basePath={BASE} searchPlaceholder={built.searchPlaceholder} />
          <ListTableCard
            title={built.title}
            columns={built.columns}
            rows={rows}
            empty={built.empty}
            page={page}
            pageCount={pageCount}
            total={built.rows.length}
            totalLabel={built.noun}
            hrefForPage={(p) => listHref(BASE, { ...query, page: p })}
            menuHref="/prudent/export"
          />
        </div>
      </Container>
    </>
  );
}

interface BuiltView {
  title: string;
  subtitle: string;
  noun: string;
  searchPlaceholder: string;
  columns: ListColumn[];
  rows: ListRow[];
  empty: React.ReactNode;
}

function buildView(query: ListQuery, scoped: TransactionView[]): BuiltView {
  const hasFilters = query.q || query.from || query.to || query.commodity || query.alerts === 'open' || query.tab;
  const today = new Date().toISOString().slice(0, 10);
  const emptyFor = (icon: React.ComponentType<React.SVGProps<SVGSVGElement>>, title: string, description: string) => (
    <EmptyState icon={icon} title={hasFilters ? `No ${title.toLowerCase()} match these filters` : `No ${title.toLowerCase()} yet`} description={hasFilters ? 'Clear a filter or widen the date range.' : description} />
  );

  if (query.view === 'reports') {
    const rows: ListRow[] = scoped
      .flatMap((v) => v.reports.map((r) => ({ v, r })))
      .filter(({ r }) => inRange(r.createdAt, query.from, query.to))
      .filter(({ r }) => !query.tab || r.status === query.tab)
      .sort((a, b) => (a.r.createdAt < b.r.createdAt ? 1 : -1))
      .map(({ v, r }) => ({
        id: r.id,
        name: r.title,
        href: txnPath(v.transaction.id),
        sortValues: { report: r.title, status: r.status, version: r.version, volume: r.verifiedActualVolume, created: r.createdAt, published: r.publishedAt },
        cells: [
          <TextWithSupport key="t" text={r.title} support={v.investee.name} href={txnPath(v.transaction.id)} />,
          <Badge key="s" tone={toneFor.reportStatus[r.status]}>
            {titleCase(r.status)}
          </Badge>,
          <span key="v" className="text-neutral-600">
            v{r.version}
          </span>,
          <TextWithSupport
            key="vol"
            text={formatVolume(r.verifiedActualVolume, v.transaction.volumeUnit)}
            support={r.verifiedActualVolume === null ? 'Not recorded' : `of ${formatVolume(v.transaction.expectedVolume, v.transaction.volumeUnit)} planned`}
          />,
          <TextWithSupport key="c" text={formatDate(r.createdAt)} support={r.verifiedAt ? `Verified ${formatDate(r.verifiedAt)}` : 'Not verified'} />,
          <span key="p" className={`whitespace-nowrap ${r.publishedAt ? 'text-neutral-900' : 'text-neutral-500'}`}>
            {r.publishedAt ? formatDate(r.publishedAt) : 'Not published'}
          </span>,
        ],
      }));
    return {
      title: 'Monitoring reports',
      subtitle: 'Every monitoring report across the portfolio: drafts, verified and published.',
      noun: 'report',
      searchPlaceholder: 'Search by investee or investor',
      columns: [
        { key: 'report', header: 'Report', sortable: true, className: 'w-[436px]' },
        { key: 'status', header: 'Status' },
        { key: 'version', header: 'Version' },
        { key: 'volume', header: 'Verified volume' },
        { key: 'created', header: 'Created' },
        { key: 'published', header: 'Published' },
      ],
      rows,
      empty: emptyFor(DocumentTextIcon, 'Monitoring reports', 'Draft a report from a transaction page; it appears here with its status.'),
    };
  }

  if (query.view === 'repayments') {
    const rows: ListRow[] = scoped
      .flatMap((v) => {
        const sorted = [...v.repayments].sort((a, b) => (a.paidAt < b.paidAt ? -1 : 1));
        let balance = v.transaction.capitalDeployedKobo;
        return sorted.map((r) => {
          balance -= r.amountKobo;
          return { v, r, after: balance };
        });
      })
      .filter(({ r }) => inRange(r.paidAt, query.from, query.to))
      .filter(({ r }) => (query.tab === 'month' ? r.paidAt.slice(0, 7) === today.slice(0, 7) : query.tab === 'year' ? r.paidAt.slice(0, 4) === today.slice(0, 4) : true))
      .sort((a, b) => (a.r.paidAt < b.r.paidAt ? 1 : -1))
      .map(({ v, r, after }) => ({
        id: r.id,
        name: `${v.investee.name} repayment on ${formatDate(r.paidAt)}`,
        href: txnPath(v.transaction.id),
        sortValues: { investee: v.investee.name, date: r.paidAt, amount: r.amountKobo, after: Math.max(0, after), commodity: v.transaction.commodity },
        cells: [
          <span key="i" className="flex items-center gap-3">
            <Avatar name={v.investee.name} />
            <TextWithSupport text={v.investee.name} support={v.investor.name} href={txnPath(v.transaction.id)} />
          </span>,
          <span key="d" className="text-neutral-600">
            {formatDate(r.paidAt)}
          </span>,
          <span key="a" className="font-medium tabular-nums text-neutral-900">
            {formatNaira(r.amountKobo)}
          </span>,
          <TextWithSupport key="o" text={<span className="tabular-nums">{formatNaira(Math.max(0, after))}</span>} support={`of ${formatNairaCompact(v.transaction.capitalDeployedKobo)} deployed`} />,
          <span key="c" className="text-neutral-600">
            {COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity}
          </span>,
        ],
      }));
    return {
      title: 'Repayments',
      subtitle: 'Principal repaid against every monitored transaction, newest first.',
      noun: 'repayment',
      searchPlaceholder: 'Search by investee or investor',
      columns: [
        { key: 'investee', header: 'Investee', sortable: true, className: 'w-[436px]' },
        { key: 'date', header: 'Paid on' },
        { key: 'amount', header: 'Amount', align: 'right' },
        { key: 'after', header: 'Outstanding after', align: 'right' },
        { key: 'commodity', header: 'Commodity' },
      ],
      rows,
      empty: emptyFor(BanknotesIcon, 'Repayments', 'Outstanding exposure equals capital deployed until a repayment is recorded.'),
    };
  }

  const rows: ListRow[] = scoped
    .filter((v) => inRange(v.transaction.startDate, query.from, query.to))
    .filter((v) => {
      if (query.tab === 'active') return v.transaction.endDate >= today;
      if (query.tab === 'closed') return v.transaction.endDate < today;
      if (query.tab === 'alerts') return v.alerts.some((a) => a.status !== 'resolved');
      return true;
    })
    .map((v) => {
      const open = v.alerts.filter((a) => a.status !== 'resolved');
      const dev = v.metrics.procurementDeviation;
      const short = dev !== null && dev > v.transaction.deviationThreshold;
      return {
        id: v.transaction.id,
        name: v.investee.name,
        href: txnPath(v.transaction.id),
        sortValues: {
          investee: v.investee.name,
          investor: v.investor.name,
          commodity: v.transaction.commodity,
          outstanding: v.metrics.outstandingPrincipalKobo,
          procurement: dev,
          alerts: open.length,
        },
        cells: [
          <span key="i" className="flex items-center gap-3">
            <Avatar name={v.investee.name} />
            <TextWithSupport text={v.investee.name} support={v.investee.sector} href={txnPath(v.transaction.id)} />
          </span>,
          <TextWithSupport key="inv" text={v.investor.name} support={`${formatDate(v.transaction.startDate)} to ${formatDate(v.transaction.endDate)}`} />,
          <span key="c" className="text-neutral-600">
            {COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity}
          </span>,
          <TextWithSupport key="cap" text={<span className="tabular-nums">{formatNairaCompact(v.metrics.outstandingPrincipalKobo)}</span>} support={`of ${formatNairaCompact(v.transaction.capitalDeployedKobo)} deployed`} />,
          <TextWithSupport
            key="p"
            text={formatVolume(v.metrics.verifiedActualVolume, v.transaction.volumeUnit)}
            support={
              dev === null ? (
                'Not yet verified'
              ) : (
                <Badge tone={short ? 'error' : 'success'}>{short ? `${formatPercent(dev)} short` : 'On target'}</Badge>
              )
            }
          />,
          open.length > 0 ? (
            <Badge key="al" tone={open.some((a) => a.severity === 'high') ? 'error' : 'warning'} className="whitespace-nowrap">
              {open.length} open
            </Badge>
          ) : (
            <Badge key="al" tone="success">
              Clear
            </Badge>
          ),
        ],
      };
    });
  return {
    title: 'Transactions',
    subtitle: 'Every monitored transaction, with its monitoring reports and repayments.',
    noun: 'transaction',
    searchPlaceholder: 'Search by investee, investor or sector',
    columns: [
      { key: 'investee', header: 'Investee', sortable: true, className: 'w-[436px]' },
      { key: 'investor', header: 'Investor' },
      { key: 'commodity', header: 'Commodity' },
      { key: 'outstanding', header: 'Outstanding' },
      { key: 'procurement', header: 'Procurement' },
      { key: 'alerts', header: 'Alerts' },
    ],
    rows,
    empty: emptyFor(TableCellsIcon, 'Transactions', 'Add a transaction to start monitoring it.'),
  };
}
