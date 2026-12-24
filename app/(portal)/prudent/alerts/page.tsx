import type { Metadata } from 'next';
import Link from 'next/link';
import { AdjustmentsHorizontalIcon, ArrowDownTrayIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { BellAlertIcon } from '@heroicons/react/24/outline';
import type { AlertSeverity, AlertStatus } from '@/lib/domain/types';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge, toneFor } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { SelectField } from '@/components/ui/select';
import { Tabs } from '@/components/ui/tabs';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { formatDate, formatDateTime, RULE_LABEL, titleCase } from '@/lib/utils/format';
import { AlertRowActions } from './_components/AlertRowActions';
import { aiDraftingEnabled } from './actions';

export const metadata: Metadata = { title: 'Alerts' };

const BASE = '/prudent/alerts';
const PAGE_SIZE = 10;
const STATUS_TABS: { key: '' | AlertStatus; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'resolved', label: 'Resolved' },
];
const SEVERITIES: AlertSeverity[] = ['high', 'medium', 'low'];
const SEVERITY_OPTIONS = [{ value: '', label: 'Any severity' }, ...SEVERITIES.map((s) => ({ value: s, label: titleCase(s) }))];
const RULE_OPTIONS = [{ value: '', label: 'Any rule' }, ...Object.entries(RULE_LABEL).map(([value, label]) => ({ value, label }))];

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

interface AlertQuery {
  tab: '' | AlertStatus;
  q: string;
  severity: string;
  rule: string;
  page: number;
}

function href(q: Partial<AlertQuery>, base: AlertQuery): string {
  const full = { ...base, ...q };
  const p = new URLSearchParams();
  if (full.tab) p.set('tab', full.tab);
  if (full.q) p.set('q', full.q);
  if (full.severity) p.set('severity', full.severity);
  if (full.rule) p.set('rule', full.rule);
  if (full.page > 1) p.set('page', String(full.page));
  const qs = p.toString();
  return qs ? `${BASE}?${qs}` : BASE;
}

/**
 * Prudent alerts list, in the same list-page pattern as transactions: page
 * header, status tabs with counts, search + filters, and a table card. Rows
 * carry Acknowledge / Resolve controls; the rules engine raises the alerts
 * (on publish and on the six-hourly run), people only triage them.
 */
export default async function AlertsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await requireSession('prudent');
  const sp = await searchParams;
  const rawTab = first(sp.tab);
  const query: AlertQuery = {
    tab: STATUS_TABS.some((t) => t.key === rawTab) ? (rawTab as AlertQuery['tab']) : '',
    q: first(sp.q).trim(),
    severity: SEVERITIES.includes(first(sp.severity) as AlertSeverity) ? first(sp.severity) : '',
    rule: first(sp.rule) in RULE_LABEL ? first(sp.rule) : '',
    page: Math.max(1, Number.parseInt(first(sp.page) || '1', 10) || 1),
  };

  const { app } = await getServices();
  const [alerts, views, aiEnabled] = await Promise.all([app.listAlerts(session), app.listTransactions(session), aiDraftingEnabled()]);
  const txn = new Map(views.map((v) => [v.transaction.id, v]));

  const q = query.q.toLowerCase();
  const base = alerts.filter((a) => {
    const v = txn.get(a.transactionId);
    if (query.severity && a.severity !== query.severity) return false;
    if (query.rule && a.rule !== query.rule) return false;
    if (q && !`${a.message} ${RULE_LABEL[a.rule] ?? a.rule} ${v?.investee.name ?? ''} ${v?.investor.name ?? ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const byTab = (tab: AlertQuery['tab']) => (tab ? base.filter((a) => a.status === tab) : base);
  const severityRank: Record<AlertSeverity, number> = { high: 0, medium: 1, low: 2 };
  const filtered = byTab(query.tab).sort((a, b) => {
    // Unresolved first, then by severity, then newest.
    const ra = a.status === 'resolved' ? 1 : 0;
    const rb = b.status === 'resolved' ? 1 : 0;
    if (ra !== rb) return ra - rb;
    if (severityRank[a.severity] !== severityRank[b.severity]) return severityRank[a.severity] - severityRank[b.severity];
    return a.createdAt < b.createdAt ? 1 : -1;
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  const sorted = applySort(
    filtered.map((a) => ({ a, sortValues: { alert: `${RULE_LABEL[a.rule] ?? a.rule} ${a.message}`, transaction: txn.get(a.transactionId)?.investee.name ?? a.transactionId, status: a.status, raised: a.createdAt } })),
    sp,
  ).map((x) => x.a);
  const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const openCount = alerts.filter((a) => a.status === 'open').length;

  const columns: ListColumn[] = [
    { key: 'alert', header: 'Alert', sortable: true },
    { key: 'transaction', header: 'Transaction' },
    { key: 'status', header: 'Status' },
    { key: 'raised', header: 'Raised' },
    { key: 'actions', header: <span className="sr-only">Triage</span>, align: 'right', sortable: false },
  ];
  const rows: ListRow[] = pageRows.map((a) => {
    const v = txn.get(a.transactionId);
    const label = v ? v.investee.name : a.transactionId;
    return {
      id: a.id,
      name: `${RULE_LABEL[a.rule] ?? a.rule} on ${label}`,
      href: `/prudent/transactions/${a.transactionId}`,
      cells: [
        <span key="a" className="flex min-w-[280px] max-w-[380px] flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <span className="font-medium text-neutral-900">{RULE_LABEL[a.rule] ?? titleCase(a.rule)}</span>
            <Badge tone={toneFor.severity[a.severity]}>{titleCase(a.severity)}</Badge>
          </span>
          <span className="text-neutral-600">{a.message}</span>
        </span>,
        <span key="t" className="flex items-center gap-3">
          <Avatar name={label} size={32} />
          <TextWithSupport text={label} support={v?.investor.name ?? ''} href={`/prudent/transactions/${a.transactionId}`} />
        </span>,
        <span key="st" className="flex min-w-[120px] max-w-[220px] flex-col gap-1">
          <Badge tone={toneFor.alertStatus[a.status]} className="self-start">
            {titleCase(a.status)}
          </Badge>
          {a.status === 'resolved' ? <span className="text-xs text-neutral-600">{a.resolutionNote || `Resolved ${formatDateTime(a.resolvedAt)}`}</span> : null}
        </span>,
        <TextWithSupport key="r" text={formatDate(a.createdAt)} support={formatDateTime(a.createdAt).split(', ')[1] ?? ''} />,
        <AlertRowActions key="x" alert={a} transactionLabel={label} aiEnabled={aiEnabled} />,
      ],
    };
  });

  const chips: { label: string; href: string }[] = [];
  if (query.severity) chips.push({ label: `${titleCase(query.severity)} severity`, href: href({ severity: '', page: 1 }, query) });
  if (query.rule) chips.push({ label: RULE_LABEL[query.rule] ?? query.rule, href: href({ rule: '', page: 1 }, query) });
  if (query.q) chips.push({ label: `“${query.q}”`, href: href({ q: '', page: 1 }, query) });
  const hasFilters = chips.length > 0 || query.tab;

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">Alerts</h1>
              <p className="text-base text-neutral-600">
                {openCount === 0 ? 'Nothing needs attention right now.' : `${openCount} open alert${openCount === 1 ? '' : 's'} need${openCount === 1 ? 's' : ''} attention.`} Raised by the rules engine; acknowledge to take ownership, resolve with a note once addressed.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <ButtonLink href="/prudent/export" variant="secondary" size="md">
                <ArrowDownTrayIcon className="h-5 w-5 text-neutral-700" aria-hidden />
                Download
              </ButtonLink>
            </div>
          </div>
          <Tabs
            label="Alert status"
            items={STATUS_TABS.map((t) => ({ href: href({ tab: t.key, page: 1 }, query), label: t.label, active: query.tab === t.key, count: byTab(t.key).length }))}
          />
        </div>
      </Container>

      <Container>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <form method="get" action={BASE} role="search" className="w-full sm:w-[400px]">
                {query.tab ? <input type="hidden" name="tab" value={query.tab} /> : null}
                {query.severity ? <input type="hidden" name="severity" value={query.severity} /> : null}
                {query.rule ? <input type="hidden" name="rule" value={query.rule} /> : null}
                <label className="relative block">
                  <span className="sr-only">Search alerts</span>
                  <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" aria-hidden />
                  <input
                    type="search"
                    name="q"
                    defaultValue={query.q}
                    placeholder="Search by rule, message, investee or investor"
                    className="h-11 w-full rounded-lg border border-neutral-300 bg-white py-2.5 pl-11 pr-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100"
                  />
                </label>
              </form>
              <details className="relative">
                <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
                  <AdjustmentsHorizontalIcon className="h-5 w-5 text-neutral-700" aria-hidden />
                  Filters
                </summary>
                <form method="get" action={BASE} className="absolute right-0 top-12 z-20 flex w-72 flex-col gap-4 rounded-lg border border-neutral-200 bg-white p-4 shadow-lg">
                  {query.tab ? <input type="hidden" name="tab" value={query.tab} /> : null}
                  {query.q ? <input type="hidden" name="q" value={query.q} /> : null}
                  <SelectField id="filter-severity" name="severity" label="Severity" size="sm" options={SEVERITY_OPTIONS} defaultValue={query.severity} />
                  <SelectField id="filter-rule" name="rule" label="Rule" size="sm" options={RULE_OPTIONS} defaultValue={query.rule} />
                  <button type="submit" className="h-10 rounded-lg border border-brand-600 bg-brand-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-brand-700">
                    Apply
                  </button>
                </form>
              </details>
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

          <ListTableCard
            title={query.tab ? `${titleCase(query.tab)} alerts` : 'All alerts'}
            columns={columns}
            rows={rows}
            empty={
              <EmptyState
                icon={BellAlertIcon}
                title={hasFilters ? 'No alerts match these filters' : 'No alerts yet'}
                description={hasFilters ? 'Clear a filter or pick another tab.' : 'Alerts appear when a published report or the scheduled risk check trips a rule.'}
              />
            }
            page={page}
            pageCount={pageCount}
            total={filtered.length}
            totalLabel="alert"
            hrefForPage={(p) => href({ page: p }, query)}
            rowMenu={false}
          />
        </div>
      </Container>
    </>
  );
}
