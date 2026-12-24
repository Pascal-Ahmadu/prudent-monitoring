import { BellAlertIcon } from '@heroicons/react/24/outline';
import type { TransactionView } from '@/lib/app/contract';
import type { Alert, AlertSeverity, AlertStatus } from '@/lib/domain/types';
import { FilterPanel, type FilterGroup } from '@/components/portal/FilterPanel';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge, toneFor } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { Tabs } from '@/components/ui/tabs';
import { formatDate, formatDateTime, RULE_LABEL, titleCase } from '@/lib/utils/format';
import { first, many, type Search } from '@/lib/utils/search-params';
import { FilterChips, SearchBox } from '@/components/portal/SearchBox';

const PAGE_SIZE = 10;
const STATUS_TABS: { key: '' | AlertStatus; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'resolved', label: 'Resolved' },
];
const severityRank: Record<AlertSeverity, number> = { high: 0, medium: 1, low: 2 };


/**
 * Read-only alerts list for investors and investees, in the list-page
 * pattern: title + supporting text, status tabs with counts, search, table
 * card. The viewer sees only alerts on its own transactions (scoped by the
 * app layer); Prudent's recommendations show under the alert they address.
 */
export async function AlertsListPage({
  basePath,
  title,
  description,
  alerts,
  views,
  counterparty,
  searchParams,
  transactionHref,
  homeHref,
  homeLabel,
}: {
  basePath: string;
  homeHref: string;
  homeLabel: string;
  title: string;
  description: string;
  alerts: Alert[];
  views: TransactionView[];
  counterparty: 'investee' | 'investor';
  searchParams: Promise<Search>;
  transactionHref?: (id: string) => string;
}) {
  const sp = await searchParams;
  const rawTab = first(sp.tab);
  const tab = STATUS_TABS.some((t) => t.key === rawTab) ? (rawTab as '' | AlertStatus) : '';
  const q = first(sp.q).trim();
  const severity = many(sp.severity).filter((x): x is AlertSeverity => x === 'high' || x === 'medium' || x === 'low');
  const rule = many(sp.rule).filter((x) => x in RULE_LABEL);
  const requestedPage = Math.max(1, Number.parseInt(first(sp.page) || '1', 10) || 1);
  const href = (next: { tab?: '' | AlertStatus; q?: string; page?: number; severity?: string[]; rule?: string[] }) => {
    const full = { tab, q, page: 1, severity, rule, ...next };
    const p = new URLSearchParams();
    if (full.tab) p.set('tab', full.tab);
    if (full.q) p.set('q', full.q);
    for (const v of full.severity) p.append('severity', v);
    for (const v of full.rule) p.append('rule', v);
    if (full.page > 1) p.set('page', String(full.page));
    const qs = p.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const txn = new Map(views.map((v) => [v.transaction.id, v]));
  const recommendations = views.flatMap((v) => v.recommendations);
  const partyName = (id: string) => {
    const v = txn.get(id);
    return v ? (counterparty === 'investee' ? v.investee.name : v.investor.name) : id;
  };
  const needle = q.toLowerCase();
  const searched = alerts.filter((a) => {
    if (severity.length && !severity.includes(a.severity)) return false;
    if (rule.length && !rule.includes(a.rule)) return false;
    return !needle || `${a.message} ${RULE_LABEL[a.rule] ?? a.rule} ${partyName(a.transactionId)}`.toLowerCase().includes(needle);
  });
  const groups: FilterGroup[] = [
    { key: 'severity', label: 'Severity', type: 'checkbox', selected: severity, options: (['high', 'medium', 'low'] as AlertSeverity[]).map((s) => ({ value: s, label: titleCase(s), count: alerts.filter((a) => a.severity === s).length })) },
    { key: 'rule', label: 'Rule', type: 'checkbox', selected: rule, options: Object.entries(RULE_LABEL).map(([value, label]) => ({ value, label, count: alerts.filter((a) => a.rule === value).length })) },
  ];
  const clearHref = href({ q: '', severity: [], rule: [] });
  const byTab = (t: '' | AlertStatus) => (t ? searched.filter((a) => a.status === t) : searched);
  const filtered = byTab(tab).sort((a, b) => {
    const ra = a.status === 'resolved' ? 1 : 0;
    const rb = b.status === 'resolved' ? 1 : 0;
    if (ra !== rb) return ra - rb;
    if (severityRank[a.severity] !== severityRank[b.severity]) return severityRank[a.severity] - severityRank[b.severity];
    return a.createdAt < b.createdAt ? 1 : -1;
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const sorted = applySort(
    filtered.map((a) => ({
      a,
      sortValues: {
        alert: `${RULE_LABEL[a.rule] ?? a.rule} ${a.message}`,
        transaction: partyName(a.transactionId),
        status: a.status,
        raised: a.createdAt,
        recommendation: recommendations.filter((r) => r.alertId === a.id).length,
      },
    })),
    sp,
  ).map((x) => x.a);
  const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const columns: ListColumn[] = [
    { key: 'alert', header: 'Alert', sortable: true },
    { key: 'transaction', header: 'Transaction' },
    { key: 'status', header: 'Status' },
    { key: 'raised', header: 'Raised' },
    { key: 'recommendation', header: "Prudent's recommendation" },
  ];
  const rows: ListRow[] = pageRows.map((a) => {
    const label = partyName(a.transactionId);
    const v = txn.get(a.transactionId);
    const recs = recommendations.filter((r) => r.alertId === a.id);
    return {
      id: a.id,
      name: `${RULE_LABEL[a.rule] ?? a.rule} on ${label}`,
      href: transactionHref?.(a.transactionId) ?? basePath,
      cells: [
        <span key="a" className="flex min-w-[260px] max-w-[360px] flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <span className="font-medium text-neutral-900">{RULE_LABEL[a.rule] ?? titleCase(a.rule)}</span>
            <Badge tone={toneFor.severity[a.severity]}>{titleCase(a.severity)}</Badge>
          </span>
          <span className="text-neutral-600">{a.message}</span>
        </span>,
        <span key="t" className="flex items-center gap-3">
          <Avatar name={label} size={32} />
          <TextWithSupport text={label} support={v ? `${formatDate(v.transaction.startDate)} to ${formatDate(v.transaction.endDate)}` : ''} href={transactionHref?.(a.transactionId)} />
        </span>,
        <span key="s" className="flex min-w-[120px] max-w-[220px] flex-col gap-1">
          <Badge tone={toneFor.alertStatus[a.status]} className="self-start">
            {titleCase(a.status)}
          </Badge>
          {a.status === 'resolved' ? <span className="text-xs text-neutral-600">{a.resolutionNote || `Resolved ${formatDateTime(a.resolvedAt)}`}</span> : null}
        </span>,
        <TextWithSupport key="r" text={formatDate(a.createdAt)} support={formatDateTime(a.createdAt).split(', ')[1] ?? ''} />,
        recs.length > 0 ? (
          <span key="rec" className="block max-w-[280px] text-neutral-700">
            {recs[recs.length - 1].text}
          </span>
        ) : (
          <span key="rec" className="text-neutral-500">
            None yet
          </span>
        ),
      ],
    };
  });

  const chipList = [
    ...severity.map((x) => ({ label: `${titleCase(x)} severity`, href: href({ severity: severity.filter((y) => y !== x) }) })),
    ...rule.map((x) => ({ label: RULE_LABEL[x] ?? x, href: href({ rule: rule.filter((y) => y !== x) }) })),
    ...(q ? [{ label: `\u201c${q}\u201d`, href: href({ q: '' }) }] : []),
  ];
  const chip = <FilterChips chips={chipList} clearHref={clearHref} />;

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
          <Breadcrumbs home={{ href: homeHref, label: homeLabel }} items={[{ label: title }]} />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">{title}</h1>
            <p className="text-base text-neutral-600">{description}</p>
          </div>
          <Tabs label="Alert status" items={STATUS_TABS.map((t) => ({ href: href({ tab: t.key }), label: t.label, active: tab === t.key, count: byTab(t.key).length }))} />
        </div>
      </Container>

      <Container>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <SearchBox action={basePath} value={q} placeholder="Search by rule, message or transaction" hidden={{ tab, severity, rule }} />
            <FilterPanel basePath={basePath} hidden={{ ...(tab ? { tab } : {}), ...(q ? { q } : {}) }} groups={groups} clearHref={clearHref} />
            </div>
            {chip}
          </div>
          <ListTableCard
            title={tab ? `${titleCase(tab)} alerts` : 'All alerts'}
            columns={columns}
            rows={rows}
            empty={
              <EmptyState
                icon={BellAlertIcon}
                title={q || tab || chipList.length ? 'No alerts match these filters' : 'No alerts'}
                description={q || tab || chipList.length ? 'Clear a filter or pick another tab.' : 'Alerts appear when Prudent publishes a report or the scheduled risk check trips a rule.'}
              />
            }
            page={page}
            pageCount={pageCount}
            total={filtered.length}
            totalLabel="alert"
            hrefForPage={(p) => href({ page: p })}
            rowMenu={Boolean(transactionHref)}
          />
        </div>
      </Container>
    </>
  );
}
