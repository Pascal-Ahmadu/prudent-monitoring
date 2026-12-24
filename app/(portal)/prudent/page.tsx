import type { Metadata } from 'next';
import { ArrowUpTrayIcon, PlusIcon } from '@heroicons/react/20/solid';
import { ActivityGauge } from '@/components/charts/ActivityGauge';
import { LineAreaChart } from '@/components/charts/LineAreaChart';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { capitalTimeline, MONTH_LABELS, ratio } from '@/lib/domain/timeline';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { formatNairaCompact } from '@/lib/utils/money';
import { formatPercent } from '@/lib/utils/format';
import { buildHref, FiltersBar, type TransactionFilters } from './_components/FiltersBar';
import { TransactionsTable } from './_components/TransactionsTable';

export const metadata: Metadata = { title: 'Dashboard' };

const PAGE_SIZE = 10;
const BASE = '/prudent';

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/**
 * Prudent dashboard per the "Desktop" dashboard spec: page header with two
 * actions, a 240px activity gauge beside the capital timeline chart (64px
 * gap), then a filters bar and the transactions table.
 */
export default async function PrudentDashboard({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await requireSession('prudent');
  const sp = await searchParams;
  const filters: TransactionFilters = {
    q: first(sp.q).trim(),
    commodity: first(sp.commodity),
    alerts: first(sp.alerts) === 'open' ? 'open' : 'all',
  };
  const requestedPage = Math.max(1, Number.parseInt(first(sp.page) || '1', 10) || 1);

  const { app } = await getServices();
  const views = await app.listTransactions(session);

  // Portfolio-wide figures (all transactions, independent of filters).
  const transactions = views.map((v) => v.transaction);
  const repayments = views.flatMap((v) => v.repayments);
  const deployed = transactions.reduce((s, t) => s + t.capitalDeployedKobo, 0);
  const repaid = repayments.reduce((s, r) => s + r.amountKobo, 0);
  const verifiedViews = views.filter((v) => v.metrics.verifiedActualVolume !== null);
  const expectedOfVerified = verifiedViews.reduce((s, v) => s + v.transaction.expectedVolume, 0);
  const verifiedVolume = verifiedViews.reduce((s, v) => s + (v.metrics.verifiedActualVolume ?? 0), 0);
  const milestones = views.flatMap((v) => v.milestones);
  const milestonesDone = milestones.filter((m) => m.status === 'done').length;

  const year = new Date().getUTCFullYear();
  const timeline = capitalTimeline(transactions, repayments, year);
  const toMillions = (kobo: number) => kobo / 100 / 1_000_000;

  // Filtered, paged table.
  const q = filters.q.toLowerCase();
  const filtered = views.filter((v) => {
    if (filters.commodity && v.transaction.commodity !== filters.commodity) return false;
    if (filters.alerts === 'open' && !v.alerts.some((a) => a.status !== 'resolved')) return false;
    if (q && !`${v.investee.name} ${v.investor.name} ${v.transaction.sector} ${v.transaction.commodity}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      {/* Page header: 30/38 title, actions 40px with 12px gap */}
      <Container>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-[30px] font-semibold leading-[38px] text-neutral-900">Dashboard</h1>
          <div className="flex items-center gap-3">
            <ButtonLink href="/prudent/export" variant="secondary" size="md">
              <ArrowUpTrayIcon className="h-5 w-5 text-neutral-700" aria-hidden />
              Export
            </ButtonLink>
            <ButtonLink href="/prudent/transactions/new" size="md">
              <PlusIcon className="h-5 w-5" aria-hidden />
              Add transaction
            </ButtonLink>
          </div>
        </div>
      </Container>

      {/* Gauge + chart, 64px gap on desktop */}
      <Container>
        <div className="flex flex-col gap-10 lg:flex-row lg:gap-16">
          <section className="flex w-full flex-col gap-6 lg:w-[240px] lg:shrink-0">
            <SectionHeader title="Portfolio health" />
            <ActivityGauge
              rings={[
                { label: 'Capital repaid', value: ratio(repaid, deployed) },
                { label: 'Procurement verified', value: ratio(verifiedVolume, expectedOfVerified) },
                { label: 'Milestones complete', value: ratio(milestonesDone, milestones.length) },
              ]}
              centre={formatPercent(ratio(repaid, deployed), 0)}
              centreLabel={`${formatNairaCompact(deployed - repaid)} outstanding of ${formatNairaCompact(deployed)}`}
            />
          </section>

          <section className="flex min-w-0 flex-1 flex-col gap-6">
            <SectionHeader title={`Capital deployed, repaid and outstanding (${year}, ₦ millions)`} />
            <LineAreaChart
              title={`Capital timeline for ${year}`}
              labels={MONTH_LABELS}
              formatValue={(v) => `₦${v.toFixed(0)}m`}
              series={[
                { label: 'Deployed', values: timeline.map((p) => toMillions(p.deployedKobo)) },
                { label: 'Repaid', values: timeline.map((p) => toMillions(p.repaidKobo)) },
                { label: 'Outstanding', values: timeline.map((p) => toMillions(p.outstandingKobo)) },
              ]}
            />
          </section>
        </div>
      </Container>

      {/* Filters + table, 24px gap */}
      <Container>
        <div className="flex flex-col gap-6">
          <FiltersBar filters={filters} basePath={BASE} />
          <TransactionsTable
            rows={rows}
            page={page}
            pageCount={pageCount}
            total={filtered.length}
            hrefForPage={(p) => buildHref(BASE, { ...filters, page: p })}
            detailPath={(id) => `/prudent/transactions/${id}`}
          />
        </div>
      </Container>
    </>
  );
}

/** Section header per spec: text-lg semibold, more-vertical affordance, 1px neutral-200 divider below. */
function SectionHeader({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-5 border-b border-neutral-200 pb-px">
      <div className="flex items-start gap-4">
        <h2 className="flex-1 text-lg font-semibold leading-7 text-neutral-900">{title}</h2>
      </div>
    </div>
  );
}
