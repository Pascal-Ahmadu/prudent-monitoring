import Link from 'next/link';
import { ArrowDownTrayIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { BuildingStorefrontIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { Tabs } from '@/components/ui/tabs';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { formatNairaCompact } from '@/lib/utils/money';
import { AddPartyModal } from './AddPartyModal';
import { AddUserModal } from './AddUserModal';

const PAGE_SIZE = 10;
export type Kind = 'investees' | 'investors';
const BASE: Record<Kind, string> = { investees: '/prudent/parties/investees', investors: '/prudent/parties/investors' };
const STATUS_TABS = [
  { key: '', label: 'All' },
  { key: 'active', label: 'With transactions' },
  { key: 'alerts', label: 'With open alerts' },
  { key: 'nousers', label: 'No portal users' },
] as const;
type Tab = (typeof STATUS_TABS)[number]['key'];

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

function href(kind: Kind, q: string, tab: Tab, page = 1): string {
  const p = new URLSearchParams();
  if (tab) p.set('tab', tab);
  if (q) p.set('q', q);
  if (page > 1) p.set('page', String(page));
  const qs = p.toString();
  return qs ? `${BASE[kind]}?${qs}` : BASE[kind];
}

interface PartyRow {
  id: string;
  name: string;
  support: string;
  transactions: number;
  deployedKobo: number;
  outstandingKobo: number;
  openAlerts: number;
  users: number;
  userEmails: string[];
}

/**
 * One parties page (investees or investors) in the list-page pattern: page
 * header with "Add ...", status tabs, search, table card. Figures roll up
 * from the transactions each party is on; "Portal users" counts the accounts
 * linked to the party, which is what access control keys on.
 */
export async function PartiesList({ kind, searchParams }: { kind: Kind; searchParams: Promise<Search> }) {
  const session = await requireSession('prudent');
  const sp = await searchParams;
  const q = first(sp.q).trim();
  const tab: Tab = STATUS_TABS.some((t) => t.key === first(sp.tab)) ? (first(sp.tab) as Tab) : '';
  const requestedPage = Math.max(1, Number.parseInt(first(sp.page) || '1', 10) || 1);

  const { app, store } = await getServices();
  const [views, investees, investors, users] = await Promise.all([app.listTransactions(session), store.investees.all(), store.investors.all(), store.users.all()]);

  const rollup = (id: string, key: 'investeeId' | 'investorId') => {
    const mine = views.filter((v) => v.transaction[key] === id);
    return {
      transactions: mine.length,
      deployedKobo: mine.reduce((s, v) => s + v.transaction.capitalDeployedKobo, 0),
      outstandingKobo: mine.reduce((s, v) => s + v.metrics.outstandingPrincipalKobo, 0),
      openAlerts: mine.reduce((s, v) => s + v.alerts.filter((a) => a.status !== 'resolved').length, 0),
      users: users.filter((u) => u.partyId === id).length,
      userEmails: users.filter((u) => u.partyId === id).map((u) => u.email),
    };
  };
  const all: PartyRow[] =
    kind === 'investees'
      ? investees.map((i) => ({ id: i.id, name: i.name, support: i.sector, ...rollup(i.id, 'investeeId') }))
      : investors.map((i) => ({ id: i.id, name: i.name, support: 'Investor', ...rollup(i.id, 'investorId') }));
  const needle = q.toLowerCase();
  const searched = all.filter((r) => !needle || `${r.name} ${r.support}`.toLowerCase().includes(needle));
  const byTab = (t: Tab) =>
    searched.filter((r) => (t === 'active' ? r.transactions > 0 : t === 'alerts' ? r.openAlerts > 0 : t === 'nousers' ? r.users === 0 : true));
  const filtered = byTab(tab).sort((a, b) => b.deployedKobo - a.deployedKobo || a.name.localeCompare(b.name));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const sorted = applySort(
    filtered.map((r) => ({ r, sortValues: { party: r.name, transactions: r.transactions, deployed: r.deployedKobo, outstanding: r.outstandingKobo, alerts: r.openAlerts, users: r.users } })),
    sp,
  ).map((x) => x.r);
  const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const columns: ListColumn[] = [
    { key: 'party', header: kind === 'investees' ? 'Investee' : 'Investor', sortable: true, className: 'w-[436px]' },
    { key: 'transactions', header: 'Transactions', align: 'right' },
    { key: 'deployed', header: 'Capital deployed', align: 'right' },
    { key: 'outstanding', header: 'Outstanding', align: 'right' },
    { key: 'alerts', header: 'Open alerts' },
    { key: 'users', header: 'Portal users', align: 'right', className: 'w-[260px]' },
  ];
  const rows: ListRow[] = pageRows.map((r) => ({
    id: r.id,
    name: r.name,
    href: `/prudent/transactions?q=${encodeURIComponent(r.name)}`,
    cells: [
      <span key="p" className="flex items-center gap-3">
        <Avatar name={r.name} />
        <TextWithSupport text={r.name} support={r.support} href={`/prudent/transactions?q=${encodeURIComponent(r.name)}`} />
      </span>,
      <span key="t" className="tabular-nums text-neutral-600">
        {r.transactions}
      </span>,
      <span key="d" className="tabular-nums text-neutral-600">
        {formatNairaCompact(r.deployedKobo)}
      </span>,
      <span key="o" className="font-medium tabular-nums text-neutral-900">
        {formatNairaCompact(r.outstandingKobo)}
      </span>,
      r.openAlerts > 0 ? (
        <Badge key="a" tone="warning" className="whitespace-nowrap">
          {r.openAlerts} open
        </Badge>
      ) : (
        <Badge key="a" tone="success">
          Clear
        </Badge>
      ),
      <span key="u" className="flex items-center justify-end gap-3 whitespace-nowrap">
        <span className="flex flex-col items-end">
          <span className={`tabular-nums ${r.users === 0 ? 'text-neutral-400' : 'text-neutral-900'}`}>{r.users}</span>
          {r.userEmails[0] ? (
            <span className="max-w-[160px] truncate text-xs text-neutral-500" title={r.userEmails.join(', ')}>
              {r.userEmails[0]}
              {r.userEmails.length > 1 ? ` +${r.userEmails.length - 1}` : ''}
            </span>
          ) : null}
        </span>
        <AddUserModal role={kind === 'investees' ? 'investee' : 'investor'} partyId={r.id} partyName={r.name} />
      </span>,
    ],
  }));

  const singular = kind === 'investees' ? 'investee' : 'investor';

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
          <Breadcrumbs home={{ href: '/prudent', label: 'Dashboard' }} items={[{ label: 'Parties', href: '/prudent/parties' }, { label: kind === 'investees' ? 'Investees' : 'Investors' }]} />
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">{kind === 'investees' ? 'Investees' : 'Investors'}</h1>
              <p className="text-base text-neutral-600">
                {kind === 'investees'
                  ? 'The businesses whose transactions Prudent monitors. Their users see only their own transactions.'
                  : 'The investors who fund monitored transactions. Their users see only the transactions they finance.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <ButtonLink href="/prudent/export" variant="secondary" size="md">
                <ArrowDownTrayIcon className="h-5 w-5 text-neutral-700" aria-hidden />
                Download
              </ButtonLink>
              <AddPartyModal kind={singular} />
            </div>
          </div>
          <Tabs
            label={`${kind === 'investees' ? 'Investee' : 'Investor'} status`}
            items={STATUS_TABS.map((t) => ({ href: href(kind, q, t.key), label: t.label, active: tab === t.key, count: byTab(t.key).length }))}
          />
        </div>
      </Container>

      <Container>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <form method="get" action={BASE[kind]} role="search" className="w-full sm:w-[400px]">
              {tab ? <input type="hidden" name="tab" value={tab} /> : null}
              <label className="relative block">
                <span className="sr-only">Search parties</span>
                <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" aria-hidden />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  placeholder={`Search ${kind} by name${kind === 'investees' ? ' or sector' : ''}`}
                  className="h-11 w-full rounded-lg border border-neutral-300 bg-white py-2.5 pl-11 pr-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100"
                />
              </label>
            </form>
            {q ? (
              <div className="flex flex-wrap items-center gap-3">
                <Link href={href(kind, '', tab)} className="inline-flex h-6 items-center gap-1 rounded-2xl bg-brand-50 py-0.5 pl-2.5 pr-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
                  “{q}”
                  <XMarkIcon className="h-3 w-3 text-brand-500" aria-hidden />
                  <span className="sr-only">(remove filter)</span>
                </Link>
              </div>
            ) : null}
          </div>

          <ListTableCard
            title={tab ? STATUS_TABS.find((t) => t.key === tab)!.label : `All ${kind}`}
            columns={columns}
            rows={rows}
            empty={
              <EmptyState
                icon={kind === 'investees' ? BuildingStorefrontIcon : UserGroupIcon}
                title={q || tab ? `No ${kind} match these filters` : `No ${kind} yet`}
                description={q || tab ? 'Try another name or tab.' : `Add an ${singular} to start monitoring its transactions.`}
              />
            }
            page={page}
            pageCount={pageCount}
            total={filtered.length}
            totalLabel={singular}
            hrefForPage={(p) => href(kind, q, tab, p)}
            menuHref="/prudent/export"
          />
        </div>
      </Container>
    </>
  );
}
