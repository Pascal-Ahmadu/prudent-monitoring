import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownTrayIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { ClipboardDocumentListIcon } from '@heroicons/react/24/outline';
import type { AuditEntry } from '@/lib/domain/types';
import { FilterPanel, type FilterGroup } from '@/components/portal/FilterPanel';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge, type Tone } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { DateRangeButton } from '@/components/ui/date-range';
import { EmptyState } from '@/components/ui/empty-state';
import { Tabs } from '@/components/ui/tabs';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { formatDateTime, titleCase } from '@/lib/utils/format';
import { formatNaira } from '@/lib/utils/money';

export const metadata: Metadata = { title: 'Audit log' };

const BASE = '/prudent/audit';
const PAGE_SIZE = 10;

/** Tabs group actions by the thing they touch; the key is the action's prefix. */
const AREA_TABS = [
  { key: '', label: 'All' },
  { key: 'transaction', label: 'Transactions' },
  { key: 'report', label: 'Reports' },
  { key: 'repayment', label: 'Repayments' },
  { key: 'alert', label: 'Alerts' },
  { key: 'party', label: 'Parties' },
] as const;
type Area = (typeof AREA_TABS)[number]['key'];
const areaOf = (action: string): Area => {
  const prefix = action.split('.')[0];
  if (prefix === 'investor' || prefix === 'investee') return 'party';
  if (prefix === 'milestone' || prefix === 'recommendation' || prefix === 'evidence') return 'transaction';
  return (AREA_TABS.find((t) => t.key === prefix)?.key ?? '') as Area;
};

const ACTION_LABEL: Record<string, string> = {
  'transaction.created': 'Transaction created',
  'transaction.investor_assigned': 'Investor assigned',
  'milestone.created': 'Milestone added',
  'milestone.completed': 'Milestone completed',
  'report.created': 'Report drafted',
  'report.updated': 'Draft updated',
  'report.verified': 'Report verified',
  'report.published': 'Report published',
  'report.amended': 'Published report amended',
  'evidence.added': 'Evidence attached',
  'repayment.recorded': 'Repayment recorded',
  'recommendation.recorded': 'Recommendation recorded',
  'alert.raised': 'Alert raised',
  'alert.acknowledged': 'Alert acknowledged',
  'alert.resolved': 'Alert resolved',
  'investor.created': 'Investor added',
  'investee.created': 'Investee added',
};
const ACTION_TONE: Record<string, Tone> = {
  'report.published': 'success',
  'report.amended': 'warning',
  'alert.raised': 'error',
  'alert.acknowledged': 'warning',
  'alert.resolved': 'success',
  'repayment.recorded': 'success',
};

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => x.split(',')).map((x) => x.trim()).filter(Boolean);
const isoDate = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

interface AuditQuery {
  tab: Area;
  q: string;
  from: string;
  to: string;
  actor: string[];
  investee: string[];
  page: number;
}

function href(q: Partial<AuditQuery>, base: AuditQuery): string {
  const full = { ...base, ...q };
  const p = new URLSearchParams();
  if (full.tab) p.set('tab', full.tab);
  if (full.q) p.set('q', full.q);
  if (full.from) p.set('from', full.from);
  if (full.to) p.set('to', full.to);
  for (const v of full.actor) p.append('actor', v);
  for (const v of full.investee) p.append('investee', v);
  if (full.page > 1) p.set('page', String(full.page));
  const qs = p.toString();
  return qs ? `${BASE}?${qs}` : BASE;
}

/** A one-line, human reading of an entry's details. */
function describe(e: AuditEntry): string {
  const d = e.details;
  const parts: string[] = [];
  if (typeof d.amountKobo === 'number') parts.push(formatNaira(d.amountKobo));
  if (typeof d.title === 'string') parts.push(d.title);
  if (typeof d.name === 'string') parts.push(d.name);
  if (typeof d.rule === 'string') parts.push(titleCase(d.rule));
  if (typeof d.severity === 'string') parts.push(`${titleCase(d.severity)} severity`);
  if (typeof d.version === 'number') parts.push(`v${d.version}`);
  if (typeof d.note === 'string' && d.note) parts.push(d.note);
  if (typeof d.alertsRaised === 'number') parts.push(`${d.alertsRaised} alert${d.alertsRaised === 1 ? '' : 's'} raised`);
  if (typeof d.verifiedActualVolume === 'number') parts.push(`${d.verifiedActualVolume} verified`);
  if (parts.length === 0) {
    const rest = Object.entries(d)
      .filter(([, v]) => typeof v === 'string' || typeof v === 'number')
      .slice(0, 3)
      .map(([k, v]) => `${titleCase(k)}: ${String(v)}`);
    return rest.join(' · ');
  }
  return parts.join(' · ');
}

/**
 * Audit log: every write the application layer recorded, newest first, in
 * the list-page pattern. Tabs group by area, the date range and search
 * narrow further. Entries link to the transaction they belong to.
 */
export default async function AuditPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await requireSession('prudent');
  const sp = await searchParams;
  const rawTab = first(sp.tab);
  const query: AuditQuery = {
    tab: AREA_TABS.some((t) => t.key === rawTab) ? (rawTab as Area) : '',
    q: first(sp.q).trim(),
    from: isoDate(first(sp.from)),
    to: isoDate(first(sp.to)),
    actor: many(sp.actor),
    investee: many(sp.investee),
    page: Math.max(1, Number.parseInt(first(sp.page) || '1', 10) || 1),
  };

  const { app, store } = await getServices();
  const [entries, views, users] = await Promise.all([app.listAuditLog(session), app.listTransactions(session), store.users.all()]);
  const userById = new Map(users.map((u) => [u.id, u]));
  const txnById = new Map(views.map((v) => [v.transaction.id, v]));
  const reportTxn = new Map(views.flatMap((v) => v.reports.map((r) => [r.id, v] as const)));
  const alertTxn = new Map(views.flatMap((v) => v.alerts.map((a) => [a.id, v] as const)));
  const milestoneTxn = new Map(views.flatMap((v) => v.milestones.map((m) => [m.id, v] as const)));
  const repaymentTxn = new Map(views.flatMap((v) => v.repayments.map((r) => [r.id, v] as const)));

  const transactionFor = (e: AuditEntry) => {
    const fromDetails = typeof e.details.transactionId === 'string' ? txnById.get(e.details.transactionId) : undefined;
    return (
      fromDetails ??
      txnById.get(e.entityId) ??
      reportTxn.get(e.entityId) ??
      alertTxn.get(e.entityId) ??
      milestoneTxn.get(e.entityId) ??
      repaymentTxn.get(e.entityId) ??
      null
    );
  };
  const actorFor = (e: AuditEntry) => (e.actorUserId === 'system' ? { name: 'System', detail: 'Scheduled risk check' } : { name: userById.get(e.actorUserId)?.name ?? e.actorUserId, detail: userById.get(e.actorUserId)?.email ?? '' });

  const q = query.q.toLowerCase();
  const searched = entries.filter((e) => {
    const day = e.at.slice(0, 10);
    if (query.from && day < query.from) return false;
    if (query.to && day > query.to) return false;
    if (query.actor.length && !query.actor.includes(e.actorUserId)) return false;
    if (query.investee.length && !query.investee.includes(transactionFor(e)?.transaction.investeeId ?? '')) return false;
    if (!q) return true;
    const v = transactionFor(e);
    const hay = `${ACTION_LABEL[e.action] ?? e.action} ${describe(e)} ${actorFor(e).name} ${v?.investee.name ?? ''} ${v?.investor.name ?? ''}`.toLowerCase();
    return hay.includes(q);
  });
  const byTab = (tab: Area) => (tab ? searched.filter((e) => areaOf(e.action) === tab) : searched);
  const filtered = byTab(query.tab).sort((a, b) => (a.at < b.at ? 1 : -1));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  const sorted = applySort(
    filtered.map((e) => ({ e, sortValues: { action: ACTION_LABEL[e.action] ?? e.action, entity: transactionFor(e)?.investee.name ?? null, actor: actorFor(e).name, when: e.at } })),
    sp,
  ).map((x) => x.e);
  const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const columns: ListColumn[] = [
    { key: 'action', header: 'Action', sortable: true },
    { key: 'entity', header: 'Transaction' },
    { key: 'actor', header: 'Actor' },
    { key: 'when', header: 'When' },
  ];
  const rows: ListRow[] = pageRows.map((e) => {
    const v = transactionFor(e);
    const actor = actorFor(e);
    const label = ACTION_LABEL[e.action] ?? titleCase(e.action.replace('.', ' '));
    const link = v ? `/prudent/transactions/${v.transaction.id}` : `/prudent/parties`;
    return {
      id: e.id,
      name: `${label} at ${formatDateTime(e.at)}`,
      href: link,
      cells: [
        <span key="a" className="flex min-w-[280px] max-w-[460px] flex-col gap-1">
          <span className="flex items-center gap-2">
            <span className="font-medium text-neutral-900">{label}</span>
            <Badge tone={ACTION_TONE[e.action] ?? 'neutral'}>{e.entityType}</Badge>
          </span>
          <span className="text-neutral-600">{describe(e) || 'No further details'}</span>
        </span>,
        v ? (
          <span key="t" className="flex items-center gap-3">
            <Avatar name={v.investee.name} size={32} />
            <TextWithSupport text={v.investee.name} support={v.investor.name} href={`/prudent/transactions/${v.transaction.id}`} />
          </span>
        ) : (
          <span key="t" className="text-neutral-500">
            Not linked to a transaction
          </span>
        ),
        <TextWithSupport key="u" text={actor.name} support={actor.detail} />,
        <span key="w" className="whitespace-nowrap text-neutral-600">
          {formatDateTime(e.at)}
        </span>,
      ],
    };
  });

  const actorOptions = [...new Set(entries.map((e) => e.actorUserId))].map((id) => ({ value: id, label: id === 'system' ? 'System (scheduled)' : (userById.get(id)?.name ?? id), count: entries.filter((e) => e.actorUserId === id).length }));
  const investeeOptions = [...new Map(views.map((v) => [v.transaction.investeeId, v.investee.name])).entries()].map(([value, label]) => ({ value, label }));
  const groups: FilterGroup[] = [
    { key: 'actor', label: 'Actor', type: 'checkbox', selected: query.actor, options: actorOptions },
    { key: 'investee', label: 'Investee', type: 'checkbox', selected: query.investee, options: investeeOptions },
  ];
  const chips: { label: string; href: string }[] = [];
  if (query.from || query.to) chips.push({ label: [query.from, query.to].filter(Boolean).join(' to '), href: href({ from: '', to: '', page: 1 }, query) });
  for (const a of query.actor) chips.push({ label: actorOptions.find((o) => o.value === a)?.label ?? a, href: href({ actor: query.actor.filter((x) => x !== a), page: 1 }, query) });
  for (const i of query.investee) chips.push({ label: investeeOptions.find((o) => o.value === i)?.label ?? i, href: href({ investee: query.investee.filter((x) => x !== i), page: 1 }, query) });
  if (query.q) chips.push({ label: `“${query.q}”`, href: href({ q: '', page: 1 }, query) });
  const hasFilters = chips.length > 0 || query.tab;
  const carried: Record<string, string> = {};
  if (query.tab) carried.tab = query.tab;
  if (query.q) carried.q = query.q;
  if (query.actor.length) carried.actor = query.actor.join(',');
  if (query.investee.length) carried.investee = query.investee.join(',');
  const filterHidden: Record<string, string> = { ...(query.tab ? { tab: query.tab } : {}), ...(query.q ? { q: query.q } : {}), ...(query.from ? { from: query.from } : {}), ...(query.to ? { to: query.to } : {}) };
  const clearHref = href({ q: '', from: '', to: '', actor: [], investee: [], page: 1 }, query);

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
          <Breadcrumbs home={{ href: '/prudent', label: 'Dashboard' }} items={[{ label: 'Audit log' }]} />
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">Audit log</h1>
              <p className="text-base text-neutral-600">Every change recorded by the platform, who made it and when. Reports keep their own version history on top of this.</p>
            </div>
            <ButtonLink href="/prudent/export" variant="secondary" size="md">
              <ArrowDownTrayIcon className="h-5 w-5 text-neutral-700" aria-hidden />
              Download
            </ButtonLink>
          </div>
          <Tabs label="Audit area" items={AREA_TABS.map((t) => ({ href: href({ tab: t.key, page: 1 }, query), label: t.label, active: query.tab === t.key, count: byTab(t.key).length }))} />
        </div>
      </Container>

      <Container>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <form method="get" action={BASE} role="search" className="w-full sm:w-[400px]">
                {query.tab ? <input type="hidden" name="tab" value={query.tab} /> : null}
                {query.from ? <input type="hidden" name="from" value={query.from} /> : null}
                {query.to ? <input type="hidden" name="to" value={query.to} /> : null}
                {query.actor.map((x) => (
                  <input key={`a-${x}`} type="hidden" name="actor" value={x} />
                ))}
                {query.investee.map((x) => (
                  <input key={`i-${x}`} type="hidden" name="investee" value={x} />
                ))}
                <label className="relative block">
                  <span className="sr-only">Search the audit log</span>
                  <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" aria-hidden />
                  <input
                    type="search"
                    name="q"
                    defaultValue={query.q}
                    placeholder="Search by action, detail, actor or investee"
                    className="h-11 w-full rounded-lg border border-neutral-300 bg-white py-2.5 pl-11 pr-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100"
                  />
                </label>
              </form>
              <div className="flex items-center gap-3">
                <DateRangeButton action={BASE} from={query.from} to={query.to} hidden={carried} className="w-full sm:w-[240px]" />
                <FilterPanel basePath={BASE} hidden={filterHidden} groups={groups} clearHref={clearHref} />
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

          <ListTableCard
            title={query.tab ? `${AREA_TABS.find((t) => t.key === query.tab)!.label} activity` : 'All activity'}
            columns={columns}
            rows={rows}
            empty={
              <EmptyState
                icon={ClipboardDocumentListIcon}
                title={hasFilters ? 'No entries match these filters' : 'Nothing recorded yet'}
                description={hasFilters ? 'Clear a filter or widen the date range.' : 'Every write to the platform lands here automatically.'}
              />
            }
            page={page}
            pageCount={pageCount}
            total={filtered.length}
            totalLabel={['entry', 'entries']}
            hrefForPage={(p) => href({ page: p }, query)}
          />
        </div>
      </Container>
    </>
  );
}
