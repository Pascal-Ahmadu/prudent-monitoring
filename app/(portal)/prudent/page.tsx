import type { Metadata } from 'next';
import { ArrowUpTrayIcon } from '@heroicons/react/20/solid';
import { BanknotesIcon, BuildingStorefrontIcon, ScaleIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { ActivityGauge } from '@/components/charts/ActivityGauge';
import { ChartCard } from '@/components/charts/ChartCard';
import { CHART_COLORS } from '@/components/charts/palette';
import { AlertList } from '@/components/portal/AlertList';
import { Greeting } from '@/components/portal/Greeting';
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
import { AddTransactionModal } from './transactions/_components/AddTransactionModal';

export const metadata: Metadata = { title: 'Dashboard' };

const PAGE_SIZE = 10;
const BASE = '/prudent';
const MONTHS_SHOWN = 6;

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const toMillions = (kobo: number) => kobo / 100 / 1_000_000;
const monthLabel = (ym: string) => MONTH_LABELS[Number(ym.slice(5, 7)) - 1];
const millions = (v: number) => `₦${v.toFixed(0)}m`;

/** Shell shared by the non-chart cards so every row uses the same #FDFDFD / #DCDCDC card. */
function CardShell({ title, description, children, className = '' }: { title: string; description: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`flex w-full flex-col rounded-lg border border-[#DCDCDC] bg-[#FDFDFD] ${className}`}>
      <header className="flex flex-col gap-0.5 border-b border-[#DCDCDC] px-5 py-4">
        <h2 className="text-xl font-bold leading-[30px] text-[#292929]">{title}</h2>
        <p className="text-sm leading-5 text-[#525252]">{description}</p>
      </header>
      {children}
    </section>
  );
}

/**
 * Prudent dashboard. Every paired row follows the gauge row's proportion:
 * a 282px card on the left and the wide card on the right, equal height.
 *   KPI row (four cards)
 *   Portfolio health | Capital flows (Chart-01)
 *   Open alerts      | Commodity prices (Chart-01)
 *   Monitoring activity (Chart-04, compact) | Capital by transaction (Chart-03)
 *   Filters + transactions table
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
  const [views, snapshots, fxRates, audit, investees, investors, user] = await Promise.all([
    app.listTransactions(session),
    store.priceSnapshots.all(),
    store.fxRates.all(),
    app.listAuditLog(session),
    store.investees.all(),
    store.investors.all(),
    store.users.get(session.userId),
  ]);
  const firstName = (user?.name ?? 'there').split(/\s+/)[0];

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
  const priorVerifiedVolume = views.reduce((s, v) => {
    const published = v.reports.filter((r) => r.status === 'published' && r.publishedAt !== null && r.publishedAt.slice(0, 10) <= prevMonthEnd && r.verifiedActualVolume !== null);
    const latestPrior = published.sort((a, b) => (a.publishedAt! < b.publishedAt! ? 1 : -1))[0];
    return s + (latestPrior?.verifiedActualVolume ?? 0);
  }, 0);

  const now = new Date().toISOString();
  const months = monthsEndingAt(now, MONTHS_SHOWN);
  const monthLabels = months.map(monthLabel);
  const sixMonths = capitalTimelineForMonths(transactions, repayments, months);
  const priceSeries = monthlyPriceSeries(snapshots, fxRates, months);
  const latest = latestPrices(snapshots, fxRates);
  const activity = monthlyActivity(audit, months);
  const openAlerts = views.flatMap((v) => v.alerts).filter((a) => a.status !== 'resolved');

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

  const rowClass = 'flex flex-col gap-6 lg:flex-row lg:items-stretch';
  const narrowClass = 'lg:w-[282px] lg:shrink-0';
  const wideClass = 'flex min-w-0 flex-1';

  return (
    <>
      <Container>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <Greeting name={firstName} subtitle={`Here is where the ${views.length} monitored transaction${views.length === 1 ? '' : 's'} stand`} />
          <div className="flex items-center gap-3">
            <ButtonLink href="/prudent/export" variant="secondary" size="md">
              <ArrowUpTrayIcon className="h-5 w-5 text-neutral-700" aria-hidden />
              Export
            </ButtonLink>
            <AddTransactionModal investees={investees.map((i) => ({ value: i.id, label: i.name }))} investors={investors.map((i) => ({ value: i.id, label: i.name }))} />
          </div>
        </div>
      </Container>

      {/* KPI cards: four across, 20px gap */}
      <Container>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            icon={BuildingStorefrontIcon}
            label="Investees monitored"
            value={String(investees.length)}
            change={cumulativeChange('investee.created', investees.length)}
            changeLabel="vs last month"
            href="/prudent/parties/investees"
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
            change={priorVerifiedVolume > 0 ? (verifiedVolume - priorVerifiedVolume) / priorVerifiedVolume : null}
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
            href="/prudent/parties/investors"
            hrefLabel="View investors"
          />
        </div>
      </Container>

      {/* Row 1: portfolio health | capital flows */}
      <Container>
        <div className={rowClass}>
          <CardShell title="Portfolio health" description="Repaid, verified and delivered, as shares of what was planned." className={narrowClass}>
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
          </CardShell>

          <div className={wideClass}>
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

      {/* Row 2: open alerts | commodity prices */}
      <Container>
        <div className={rowClass}>
          <CardShell title="Open alerts" description="Unresolved risks raised by the rules engine, newest first." className={narrowClass}>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <AlertList
                alerts={openAlerts}
                recommendations={views.flatMap((v) => v.recommendations)}
                transactionLabel={(id) => {
                  const v = views.find((x) => x.transaction.id === id);
                  return v ? { label: v.investee.name, href: `/prudent/transactions/${id}` } : null;
                }}
                emptyTitle="No open alerts"
              />
            </div>
          </CardShell>

          <div className={wideClass}>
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
          </div>
        </div>
      </Container>

      {/* Row 3: monitoring activity | capital by transaction */}
      <Container>
        <div className={rowClass}>
          <div className={`flex ${narrowClass}`}>
            <ChartCard
              kind="column"
              compact
              title="Monitoring activity"
              description="What Prudent recorded each month, counted from the audit log."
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

          <div className={wideClass}>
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
          </div>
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
