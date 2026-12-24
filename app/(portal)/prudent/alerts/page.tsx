import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownTrayIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { BellAlertIcon } from '@heroicons/react/24/outline';
import type { AlertSeverity, AlertStatus } from '@/lib/domain/types';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge, toneFor } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterPanel, type FilterGroup } from '@/components/portal/FilterPanel';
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

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => x.split(',')).map((x) => x.trim()).filter(Boolean);

interface AlertQuery {
  tab: '' | AlertStatus;
  q: string;
  severity: string[];
  rule: string[];
  investee: string[];
  investor: string[];
  page: number;
}

function href(q: Partial<AlertQuery>, base: AlertQuery): string {
  const full = { ...base, ...q };
  const p = new URLSearchParams();
  if (full.tab) p.set('tab', full.tab);
  if (full.q) p.set('q', full.q);
  for (const v of full.severity) p.append('severity', v);
  for (const v of full.rule) p.append('rule', v);
  for (const v of full.investee) p.append('investee', v);
  for (const v of full.investor) p.append('investor', v);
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
    severity: many(sp.severity).filter((x) => SEVERITIES.includes(x as AlertSeverity)),
    rule: many(sp.rule).filter((x) => x in RULE_LABEL),
    investee: many(sp.investee),
    investor: many(sp.investor),
    page: Math.max(1, Number.parseInt(first(sp.page) || '1', 10) || 1),
  };

  const { app } = await getServices();
  const [alerts, views, aiEnabled] = await Promise.all([app.listAlerts(session), app.listTransactions(session), aiDraftingEnabled()]);
  const txn = new Map(views.map((v) => [v.transaction.id, v]));

  const q = query.q.toLowerCase();
  const base = alerts.filter((a) => {
    const v = txn.get(a.transactionId);
    if (query.severity.length && !query.severity.includes(a.severity)) return false;
    if (query.rule.length && !query.rule.includes(a.rule)) return false;
    if (query.investee.length && !(v && query.investee.includes(v.transaction.investeeId))) return false;
    if (query.investor.length && !(v && query.investor.includes(v.transaction.investorId))) return false;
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

  const parties = [...new Map(views.map((v) => [v.transaction.investeeId, v.investee.name])).entries()];
  const investorsSeen = [...new Map(views.map((v) => [v.transaction.investorId, v.investor.name])).entries()];
  const countBy = (pick: (a: (typeof alerts)[number]) => string | undefined) => alerts.reduce<Record<string, number>>((acc, a) => { const k = pick(a); if (k) acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});
  const bySeverity = countBy((a) => a.severity);
  const byRule = countBy((a) => a.rule);
  const byInvestee = countBy((a) => txn.get(a.transactionId)?.transaction.investeeId);
  const byInvestor = countBy((a) => txn.get(a.transactionId)?.transaction.investorId);
  const groups: FilterGroup[] = [
    { key: 'severity', label: 'Severity', type: 'checkbox', selected: query.severity, options: SEVERITIES.map((s) => ({ value: s, label: titleCase(s), count: bySeverity[s] ?? 0 })) },
    { key: 'rule', label: 'Rule', type: 'checkbox', selected: query.rule, options: Object.entries(RULE_LABEL).map(([value, label]) => ({ value, label, count: byRule[value] ?? 0 })) },
    { key: 'investee', label: 'Investee', type: 'checkbox', selected: query.investee, options: parties.map(([value, label]) => ({ value, label, count: byInvestee[value] ?? 0 })) },
    { key: 'investor', label: 'Investor', type: 'checkbox', selected: query.investor, options: investorsSeen.map(([value, label]) => ({ value, label, count: byInvestor[value] ?? 0 })) },
  ];
  const chips: { label: string; href: string }[] = [
    ...query.severity.map((x) => ({ label: `${titleCase(x)} severity`, href: href({ severity: query.severity.filter((y) => y !== x), page: 1 }, query) })),
    ...query.rule.map((x) => ({ label: RULE_LABEL[x] ?? x, href: href({ rule: query.rule.filter((y) => y !== x), page: 1 }, query) })),
    ...query.investee.map((x) => ({ label: parties.find(([id]) => id === x)?.[1] ?? x, href: href({ investee: query.investee.filter((y) => y !== x), page: 1 }, query) })),
    ...query.investor.map((x) => ({ label: investorsSeen.find(([id]) => id === x)?.[1] ?? x, href: href({ investor: query.investor.filter((y) => y !== x), page: 1 }, query) })),
    ...(query.q ? [{ label: `“${query.q}”`, href: href({ q: '', page: 1 }, query) }] : []),
  ];
  const hasFilters = chips.length > 0 || query.tab;
  const clearHref = href({ q: '', severity: [], rule: [], investee: [], investor: [], page: 1 }, query);

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
          <Breadcrumbs home={{ href: '/prudent', label: 'Dashboard' }} items={[{ label: 'Alerts' }]} />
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
                {query.severity.map((x) => (
                  <input key={`s-${x}`} type="hidden" name="severity" value={x} />
                ))}
                {query.rule.map((x) => (
                  <input key={`r-${x}`} type="hidden" name="rule" value={x} />
                ))}
                {query.investee.map((x) => (
                  <input key={`i-${x}`} type="hidden" name="investee" value={x} />
                ))}
                {query.investor.map((x) => (
                  <input key={`v-${x}`} type="hidden" name="investor" value={x} />
                ))}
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
              <FilterPanel basePath={BASE} hidden={{ ...(query.tab ? { tab: query.tab } : {}), ...(query.q ? { q: query.q } : {}) }} groups={groups} clearHref={clearHref} />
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
