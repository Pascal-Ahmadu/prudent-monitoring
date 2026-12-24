import type { Metadata } from 'next';
import { ArrowUpTrayIcon, PlusIcon } from '@heroicons/react/20/solid';
import { BanknotesIcon, BuildingStorefrontIcon, ScaleIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { ActivityGauge } from '@/components/charts/ActivityGauge';
import { ChartCard } from '@/components/charts/ChartCard';
import { CHART_COLORS } from '@/components/charts/palette';
import { AlertList } from '@/components/portal/AlertList';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { KpiCard } from '@/components/ui/kpi-card';
import { ACTIVITY_ACTIONS, lastMonthChange, monthlyActivity, sum } from '@/lib/domain/activity-series';
import { COMMODITIES, latestPrices, monthlyPriceSeries, monthsEndingAt } from '@/lib/domain/market-series';
import { capitalTimelineForMonths, MONTH_LABELS, monthOverMonth, ratio } from '@/lib/domain/timeline';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { COMMODITY_LABEL, formatPercent } from '@/lib/utils/format';
import { formatNairaCompact } from '@/lib/utils/money';
import { buildHref, FiltersBar, type TransactionFilters } from './_components/FiltersBar';
import { TransactionsTable } from './_components/TransactionsTable';

export const metadata: Metadata = { title: 'Dashboard' };

const PAGE_SIZE = 10;
const BASE = '/prudent';
const MONTHS_SHOWN = 6;

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const toMillions = (kobo: number) => kobo / 100 / 1_000_000;
const monthLabel = (ym: string) => MONTH_LABELS[Number(ym.slice(5, 7)) - 1];
const millions = (v: number) => `₦${v.toFixed(0)}m`;

/**
 * Prudent dashboard laid out as a grid inside the 1280px container:
 *   row 1: portfolio-health gauge (240px) + Capital flows card (Chart-01)
 *   row 2: Commodity prices (Chart-01) | Monitoring activity (Chart-04)
 *   row 3: Capital by transaction (Chart-03), full width
 *   row 4: filters bar + transactions table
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

  const { app, store } = await getServices();
  const [views, snapshots, fxRates, audit, investees, investors] = await Promise.all([
    app.listTransactions(session),
    store.priceSnapshots.all(),
    store.fxRates.all(),
    app.listAuditLog(session),
    store.investees.all(),
    store.investors.all(),
  ]);

  // KPI deltas: how a cumulative count stood at the end of last month versus now.
  const prevMonthEnd = `${monthsEndingAt(new Date().toISOString(), 2)[0]}-99`;
  const cumulativeChange = (action: string, total: number) => {
    const before = audit.filter((e) => e.action === action && e.at.slice(0, 10) <= prevMonthEnd).length;
    return before > 0 ? (total - before) / before : null;
  };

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

  const now = new Date().toISOString();
  const months = monthsEndingAt(now, MONTHS_SHOWN);
  const monthLabels = months.map(monthLabel);
  const sixMonths = capitalTimelineForMonths(transactions, repayments, months);
  const priceSeries = monthlyPriceSeries(snapshots, fxRates, months);
  const latest = latestPrices(snapshots, fxRates);
  const activity = monthlyActivity(audit, months);

  // Per-transaction figures for the horizontal bar chart (₦ millions).
  const perTxn = views.map((v) => ({
    label: v.investee.name,
    deployed: toMillions(v.transaction.capitalDeployedKobo),
    repaid: toMillions(v.metrics.totalRepaidKobo),
    outstanding: toMillions(v.metrics.outstandingPrincipalKobo),
    stockAtMarket: v.metrics.marketValueOfStockKobo === null ? null : toMillions(v.metrics.marketValueOfStockKobo),
    stockAtPlan: v.metrics.verifiedActualVolume === null ? null : toMillions(v.metrics.verifiedActualVolume * v.transaction.projectedSellingPricePerUnitKobo),
  }));
  const totalOf = (key: 'deployed' | 'repaid' | 'outstanding' | 'stockAtMarket' | 'stockAtPlan') => perTxn.reduce((s, t) => s + (t[key] ?? 0), 0);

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

      {/* KPI cards: four equal cards, 20px gap */}
      <Container>
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          <KpiCard
            icon={BuildingStorefrontIcon}
            label="Investees monitored"
            value={String(investees.length)}
            change={cumulativeChange('investee.created', investees.length)}
            changeLabel="vs last month"
            href="/prudent/parties"
            hrefLabel="View investees"
          />
          <KpiCard
            icon={BanknotesIcon}
            label="Capital deployed"
            value={formatNairaCompact(deployed)}
            change={monthOverMonth(sixMonths, 'deployedKobo')}
            changeLabel="vs last month"
            href="/prudent/transactions"
            hrefLabel="View transactions"
          />
          <KpiCard
            icon={ScaleIcon}
            label="Verified procurement"
            value={`${verifiedVolume.toLocaleString('en-US')} MT`}
            change={(() => {
              const prior = views.reduce((s, v) => {
                const published = v.reports.filter((r) => r.status === 'published' && r.publishedAt !== null && r.publishedAt.slice(0, 10) <= prevMonthEnd && r.verifiedActualVolume !== null);
                const latestPrior = published.sort((a, b) => (a.publishedAt! < b.publishedAt! ? 1 : -1))[0];
                return s + (latestPrior?.verifiedActualVolume ?? 0);
              }, 0);
              return prior > 0 ? (verifiedVolume - prior) / prior : null;
            })()}
            changeLabel="vs last month"
            href="/prudent/transactions"
            hrefLabel="View procurement"
          />
          <KpiCard
            icon={UserGroupIcon}
            label="Investors"
            tag={`${new Set(views.filter((v) => v.alerts.some((a) => a.status !== 'resolved')).map((v) => v.investor.id)).size} with alerts`}
            value={String(investors.length)}
            change={cumulativeChange('investor.created', investors.length)}
            changeLabel="vs last month"
            href="/prudent/parties"
            hrefLabel="View investors"
          />
        </div>
      </Container>

      {/* Row 1: gauge + capital flows */}
      <Container>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
          <section className="flex w-full flex-col rounded-lg border border-[#DCDCDC] bg-[#FDFDFD] lg:w-[282px] lg:shrink-0">
            <header className="flex flex-col gap-0.5 border-b border-[#DCDCDC] px-5 py-4">
              <h2 className="text-xl font-bold leading-[30px] text-[#292929]">Portfolio health</h2>
              <p className="text-sm leading-5 text-[#525252]">Repaid, verified and delivered, as shares of what was planned.</p>
            </header>
            <div className="flex flex-1 flex-col justify-center px-5 py-4">
              <ActivityGauge
                rings={[
                  { label: 'Capital repaid', value: ratio(repaid, deployed) },
                  { label: 'Procurement verified', value: ratio(verifiedVolume, expectedOfVerified) },
                  { label: 'Milestones complete', value: ratio(milestonesDone, milestones.length) },
                ]}
                centre={formatPercent(ratio(repaid, deployed), 0)}
                centreLabel={`${formatNairaCompact(deployed - repaid)} outstanding of ${formatNairaCompact(deployed)}`}
              />
            </div>
          </section>

          <div className="flex min-w-0 flex-1">
            <ChartCard
              title="Capital flows"
              description="Cumulative capital deployed, principal repaid and outstanding exposure across every monitored transaction, month by month. Computed from recorded transactions and repayments."
              labels={monthLabels}
              format="naira-millions"
              stats={[
                { key: 'deployed', label: 'Deployed', value: formatNairaCompact(deployed), change: monthOverMonth(sixMonths, 'deployedKobo'), changeLabel: 'vs last month' },
                { key: 'repaid', label: 'Repaid', value: formatNairaCompact(repaid), change: monthOverMonth(sixMonths, 'repaidKobo'), changeLabel: 'vs last month' },
                { key: 'outstanding', label: 'Outstanding', value: formatNairaCompact(deployed - repaid), change: monthOverMonth(sixMonths, 'outstandingKobo'), changeLabel: 'vs last month' },
              ]}
              series={[
                { key: 'deployed', label: 'Deployed', color: CHART_COLORS[0], values: sixMonths.map((p) => toMillions(p.deployedKobo)) },
                { key: 'repaid', label: 'Repaid', color: CHART_COLORS[1], values: sixMonths.map((p) => toMillions(p.repaidKobo)) },
                { key: 'outstanding', label: 'Outstanding', color: CHART_COLORS[2], values: sixMonths.map((p) => toMillions(p.outstandingKobo)) },
              ]}
            />
          </div>
        </div>
      </Container>

      {/* Row 2: commodity prices | monitoring activity, 7:5 */}
      <Container>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 [&>*:first-child]:lg:col-span-7 [&>*:last-child]:lg:col-span-5">
          <ChartCard
            title="Commodity prices"
            description="Latest stored market price per commodity in naira per tonne, converted at the stored USD/NGN rate. Simulated series are indicative only and labelled; prices refresh every six hours."
            labels={monthLabels}
            format="naira-thousands"
            stats={latest.map((p) => ({
              key: p.commodity,
              label: `${COMMODITY_LABEL[p.commodity] ?? p.commodity}${p.isSimulated ? ' (simulated)' : ''}`,
              value: p.latestKobo === null ? '—' : formatNairaCompact(p.latestKobo),
              change: p.change,
              changeLabel: 'vs previous quote',
            }))}
            series={COMMODITIES.map((c, i) => ({
              key: c,
              label: COMMODITY_LABEL[c] ?? c,
              color: CHART_COLORS[i],
              values: priceSeries[c].map((k) => (k === null ? null : k / 100 / 1000)),
            }))}
          />
          <ChartCard
            kind="column"
            title="Monitoring activity"
            description="What Prudent recorded each month, counted from the audit log: transactions created, reports published, repayments recorded, alerts raised and recommendations made."
            labels={monthLabels}
            format="count"
            stats={ACTIVITY_ACTIONS.map((a) => ({
              key: a.key,
              label: a.label,
              value: String(sum(activity[a.key])),
              change: lastMonthChange(activity[a.key]),
              changeLabel: 'vs last month',
            }))}
            series={ACTIVITY_ACTIONS.map((a, i) => ({ key: a.key, label: a.label, color: CHART_COLORS[i], values: activity[a.key] }))}
          />
        </div>
      </Container>

      {/* Row 3: per-transaction bars | open alerts, 7:5 */}
      <Container>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 [&>*:first-child]:lg:col-span-7 [&>*:last-child]:lg:col-span-5">
        <ChartCard
          kind="bar"
          title="Capital by transaction"
          description="For each monitored transaction: capital deployed, principal repaid, outstanding exposure, and the verified stock valued at today's market price and at the projected selling price. ₦ millions."
          labels={perTxn.map((t) => t.label)}
          format="naira-millions"
          stats={[
            { key: 'deployed', label: 'Deployed', value: millions(totalOf('deployed')), change: monthOverMonth(sixMonths, 'deployedKobo'), changeLabel: 'vs last month' },
            { key: 'repaid', label: 'Repaid', value: millions(totalOf('repaid')), change: monthOverMonth(sixMonths, 'repaidKobo'), changeLabel: 'vs last month' },
            { key: 'outstanding', label: 'Outstanding', value: millions(totalOf('outstanding')), change: monthOverMonth(sixMonths, 'outstandingKobo'), changeLabel: 'vs last month' },
            { key: 'stockAtMarket', label: 'Stock at market', value: millions(totalOf('stockAtMarket')), change: null },
            { key: 'stockAtPlan', label: 'Stock at plan', value: millions(totalOf('stockAtPlan')), change: null },
          ]}
          series={[
            { key: 'deployed', label: 'Deployed', color: CHART_COLORS[0], values: perTxn.map((t) => t.deployed) },
            { key: 'repaid', label: 'Repaid', color: CHART_COLORS[1], values: perTxn.map((t) => t.repaid) },
            { key: 'outstanding', label: 'Outstanding', color: CHART_COLORS[2], values: perTxn.map((t) => t.outstanding) },
            { key: 'stockAtMarket', label: 'Stock at market', color: CHART_COLORS[3], values: perTxn.map((t) => t.stockAtMarket) },
            { key: 'stockAtPlan', label: 'Stock at plan', color: CHART_COLORS[4], values: perTxn.map((t) => t.stockAtPlan) },
          ]}
        />

        <section className="flex w-full flex-col rounded-lg border border-[#DCDCDC] bg-[#FDFDFD]">
          <header className="flex flex-col gap-0.5 border-b border-[#DCDCDC] px-5 py-4">
            <h2 className="text-xl font-bold leading-[30px] text-[#292929]">Open alerts</h2>
            <p className="text-sm leading-5 text-[#525252]">
              Risks raised automatically by the rules engine and not yet resolved, newest first. Recommendations recorded against an alert appear beneath it.
            </p>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <AlertList
              alerts={views.flatMap((v) => v.alerts).filter((a) => a.status !== 'resolved')}
              recommendations={views.flatMap((v) => v.recommendations)}
              transactionLabel={(id) => {
                const v = views.find((x) => x.transaction.id === id);
                return v ? { label: v.investee.name, href: `/prudent/transactions/${id}` } : null;
              }}
              emptyTitle="No open alerts"
            />
          </div>
        </section>
        </div>
      </Container>

      {/* Row 4: filters + table */}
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
