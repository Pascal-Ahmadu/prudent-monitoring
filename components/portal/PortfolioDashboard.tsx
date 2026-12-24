import Link from 'next/link';
import type { ReactNode } from 'react';
import { BanknotesIcon, BellAlertIcon, DocumentTextIcon, ScaleIcon, ShieldCheckIcon } from '@heroicons/react/24/outline';
import type { TransactionView } from '@/lib/app/contract';
import type { FxRate, PriceSnapshot } from '@/lib/domain/types';
import { ActivityGauge } from '@/components/charts/ActivityGauge';
import { ChartCard } from '@/components/charts/ChartCard';
import { CHART_COLORS } from '@/components/charts/palette';
import { AlertList } from '@/components/portal/AlertList';
import { CardShell } from '@/components/portal/CardShell';
import { Greeting } from '@/components/portal/Greeting';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge, toneFor } from '@/components/ui/badge';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { KpiCard } from '@/components/ui/kpi-card';
import { COMMODITIES, latestPrices, monthlyPriceSeries, monthsEndingAt } from '@/lib/domain/market-series';
import { capitalTimelineForMonths, MONTH_LABELS, monthOverMonth, ratio } from '@/lib/domain/timeline';
import { COMMODITY_LABEL, formatDate, formatPercent, formatVolume, titleCase } from '@/lib/utils/format';
import { formatNairaCompact } from '@/lib/utils/money';

const MONTHS_SHOWN = 6;
const toMillions = (kobo: number) => kobo / 100 / 1_000_000;
const monthLabel = (ym: string) => MONTH_LABELS[Number(ym.slice(5, 7)) - 1];
const millions = (v: number) => `₦${v.toFixed(0)}m`;

export interface PortfolioDashboardProps {
  /** Signed-in user's first name for the greeting. */
  firstName: string;
  subtitle: string;
  /** Transactions in the viewer's scope (already filtered by the app layer). */
  views: TransactionView[];
  snapshots: PriceSnapshot[];
  fxRates: FxRate[];
  /** Where a transaction row links (null when the viewer has no detail page yet). */
  transactionHref?: (id: string) => string;
  alertsHref: string;
  /** Right-hand header actions, e.g. an export link. */
  actions?: ReactNode;
  /** Extra narrow card for the third row (e.g. investors with access); defaults to latest reports. */
  thirdRowNarrow?: ReactNode;
  /** The counterparty column: an investor sees investees, an investee sees investors. */
  counterparty: 'investee' | 'investor';
  /** Request search params, for column sorting. */
  sp?: Record<string, string | string[] | undefined>;
}

/**
 * The shared portal dashboard, in the same rows as the Prudent one:
 *   KPI row (four cards)
 *   Portfolio health | Capital flows
 *   Open alerts      | Commodity prices
 *   Latest reports   | Capital by transaction
 *   Transactions table
 * Everything is computed from the viewer's own transactions, so an investor
 * only ever sees the deals it finances and an investee only its own.
 */
export function PortfolioDashboard({ firstName, subtitle, views, snapshots, fxRates, transactionHref, alertsHref, actions, thirdRowNarrow, counterparty, sp = {} }: PortfolioDashboardProps) {
  const transactions = views.map((v) => v.transaction);
  const repayments = views.flatMap((v) => v.repayments);
  const deployed = transactions.reduce((s, t) => s + t.capitalDeployedKobo, 0);
  const repaid = repayments.reduce((s, r) => s + r.amountKobo, 0);
  const verifiedViews = views.filter((v) => v.metrics.verifiedActualVolume !== null);
  const expectedOfVerified = verifiedViews.reduce((s, v) => s + v.transaction.expectedVolume, 0);
  const verifiedVolume = verifiedViews.reduce((s, v) => s + (v.metrics.verifiedActualVolume ?? 0), 0);
  const milestones = views.flatMap((v) => v.milestones);
  const milestonesDone = milestones.filter((m) => m.status === 'done').length;
  const openAlerts = views.flatMap((v) => v.alerts).filter((a) => a.status !== 'resolved');
  const publishedReports = views
    .flatMap((v) => v.reports.filter((r) => r.status === 'published').map((r) => ({ v, r })))
    .sort((a, b) => ((a.r.publishedAt ?? '') < (b.r.publishedAt ?? '') ? 1 : -1));

  const now = new Date().toISOString();
  const months = monthsEndingAt(now, MONTHS_SHOWN);
  const monthLabels = months.map(monthLabel);
  const sixMonths = capitalTimelineForMonths(transactions, repayments, months);
  const priceSeries = monthlyPriceSeries(snapshots, fxRates, months);
  const latest = latestPrices(snapshots, fxRates);
  const myCommodities = new Set(transactions.map((t) => t.commodity));
  const commodities = COMMODITIES.filter((c) => myCommodities.size === 0 || myCommodities.has(c));

  const perTxn = views.map((v) => ({
    label: counterparty === 'investee' ? v.investee.name : v.investor.name,
    deployed: toMillions(v.transaction.capitalDeployedKobo),
    repaid: toMillions(v.metrics.totalRepaidKobo),
    outstanding: toMillions(v.metrics.outstandingPrincipalKobo),
    stockAtMarket: v.metrics.marketValueOfStockKobo === null ? null : toMillions(v.metrics.marketValueOfStockKobo),
  }));
  const totalOf = (key: 'deployed' | 'repaid' | 'outstanding' | 'stockAtMarket') => perTxn.reduce((s, t) => s + (t[key] ?? 0), 0);

  const rowClass = 'flex flex-col gap-6 lg:flex-row lg:items-stretch';
  const narrowClass = 'lg:w-[282px] lg:shrink-0';
  const wideClass = 'flex min-w-0 flex-1';
  const href = (id: string) => transactionHref?.(id) ?? alertsHref;

  const columns: ListColumn[] = [
    { key: 'party', header: counterparty === 'investee' ? 'Investee' : 'Investor', sortable: true, className: 'w-[380px]' },
    { key: 'commodity', header: 'Commodity' },
    { key: 'outstanding', header: 'Outstanding' },
    { key: 'procurement', header: 'Procurement' },
    { key: 'report', header: 'Latest report' },
    { key: 'alerts', header: 'Alerts' },
  ];
  const rows: ListRow[] = views.map((v) => {
    const open = v.alerts.filter((a) => a.status !== 'resolved');
    const dev = v.metrics.procurementDeviation;
    const short = dev !== null && dev > v.transaction.deviationThreshold;
    const party = counterparty === 'investee' ? v.investee : v.investor;
    const support = counterparty === 'investee' ? v.investee.sector : `${formatDate(v.transaction.startDate)} to ${formatDate(v.transaction.endDate)}`;
    const latestReport = v.reports.filter((r) => r.status === 'published').sort((a, b) => ((a.publishedAt ?? '') < (b.publishedAt ?? '') ? 1 : -1))[0];
    return {
      id: v.transaction.id,
      name: party.name,
      href: href(v.transaction.id),
      sortValues: {
        party: party.name,
        commodity: v.transaction.commodity,
        outstanding: v.metrics.outstandingPrincipalKobo,
        procurement: dev,
        report: latestReport?.publishedAt ?? null,
        alerts: open.length,
      },
      cells: [
        <span key="p" className="flex items-center gap-3">
          <Avatar name={party.name} />
          <TextWithSupport text={party.name} support={support} href={transactionHref ? transactionHref(v.transaction.id) : undefined} />
        </span>,
        <span key="c" className="text-neutral-600">
          {COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity}
        </span>,
        <TextWithSupport key="o" text={<span className="tabular-nums">{formatNairaCompact(v.metrics.outstandingPrincipalKobo)}</span>} support={`of ${formatNairaCompact(v.transaction.capitalDeployedKobo)} deployed`} />,
        <TextWithSupport
          key="pr"
          text={formatVolume(v.metrics.verifiedActualVolume, v.transaction.volumeUnit)}
          support={dev === null ? 'Not yet verified' : <Badge tone={short ? 'error' : 'success'}>{short ? `${formatPercent(dev)} short` : 'On target'}</Badge>}
        />,
        latestReport ? (
          <TextWithSupport key="r" text={latestReport.title} support={`Published ${formatDate(latestReport.publishedAt)}`} />
        ) : (
          <span key="r" className="text-neutral-500">
            None published
          </span>
        ),
        open.length > 0 ? (
          <Badge key="a" tone={open.some((a) => a.severity === 'high') ? 'error' : 'warning'} className="whitespace-nowrap">
            {open.length} open
          </Badge>
        ) : (
          <Badge key="a" tone="success">
            Clear
          </Badge>
        ),
      ],
    };
  });

  // Table paging: 10 rows per page, sorted first; the URL keeps the other params.
  const PAGE_SIZE = 10;
  const sortedRows = applySort(rows, sp);
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE));
  const requested = Number.parseInt((Array.isArray(sp.page) ? sp.page[0] : sp.page) || '1', 10) || 1;
  const page = Math.min(Math.max(1, requested), pageCount);
  const pagedRows = sortedRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === 'string' && v && k !== 'page') params.set(k, v);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return qs ? `?${qs}#transactions` : '#transactions';
  };

  return (
    <>
      <Container>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <Greeting name={firstName} subtitle={subtitle} />
          {actions ? <div className="flex items-center gap-3">{actions}</div> : null}
        </div>
      </Container>

      <Container>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard icon={BanknotesIcon} label="Capital deployed" value={formatNairaCompact(deployed)} change={monthOverMonth(sixMonths, 'deployedKobo')} changeLabel="vs last month" href={alertsHref} hrefLabel="View alerts" />
          <KpiCard icon={ShieldCheckIcon} label="Principal repaid" value={formatNairaCompact(repaid)} change={monthOverMonth(sixMonths, 'repaidKobo')} changeLabel="vs last month" href={alertsHref} hrefLabel="View alerts" />
          <KpiCard icon={ScaleIcon} label="Verified procurement" value={`${verifiedVolume.toLocaleString('en-US')} MT`} change={null} href={alertsHref} hrefLabel="View alerts" />
          <KpiCard
            icon={BellAlertIcon}
            label="Open alerts"
            tag={openAlerts.some((a) => a.severity === 'high') ? 'High severity' : undefined}
            value={String(openAlerts.length)}
            change={null}
            href={alertsHref}
            hrefLabel="View alerts"
          />
        </div>
      </Container>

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
              description="Cumulative capital deployed, principal repaid and outstanding exposure across your transactions, month by month."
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

      <Container>
        <div className={rowClass}>
          <CardShell title="Open alerts" description="Unresolved risks raised by Prudent's rules engine, newest first." className={narrowClass}>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <AlertList
                alerts={openAlerts}
                recommendations={views.flatMap((v) => v.recommendations)}
                transactionLabel={(id) => {
                  const v = views.find((x) => x.transaction.id === id);
                  return v ? { label: counterparty === 'investee' ? v.investee.name : v.investor.name, href: href(id) } : null;
                }}
                emptyTitle="No open alerts"
              />
            </div>
          </CardShell>
          <div className={wideClass}>
            <ChartCard
              title="Commodity prices"
              description="Latest stored market price for the commodities in your transactions, in naira per tonne at the stored USD/NGN rate. Simulated series are labelled; prices refresh every six hours."
              labels={monthLabels}
              format="naira-thousands"
              stats={latest
                .filter((p) => commodities.includes(p.commodity))
                .map((p) => ({
                  key: p.commodity,
                  label: `${COMMODITY_LABEL[p.commodity] ?? p.commodity}${p.isSimulated ? ' (simulated)' : ''}`,
                  value: p.latestKobo === null ? 'No quote' : formatNairaCompact(p.latestKobo),
                  change: p.change,
                  changeLabel: 'vs previous quote',
                }))}
              series={commodities.map((c) => ({
                key: c,
                label: COMMODITY_LABEL[c] ?? c,
                color: CHART_COLORS[COMMODITIES.indexOf(c)],
                values: priceSeries[c].map((k) => (k === null ? null : k / 100 / 1000)),
              }))}
            />
          </div>
        </div>
      </Container>

      <Container>
        <div className={rowClass}>
          {thirdRowNarrow ?? (
            <CardShell title="Latest reports" description="Published monitoring reports, newest first." className={narrowClass}>
              {publishedReports.length === 0 ? (
                <EmptyState icon={DocumentTextIcon} title="No published reports" description="Reports appear here once Prudent publishes them." />
              ) : (
                <ul className="divide-y divide-neutral-200">
                  {publishedReports.slice(0, 5).map(({ v, r }) => (
                    <li key={r.id} className="flex flex-col gap-1 px-5 py-3">
                      <Link href={href(v.transaction.id)} className="text-sm font-medium text-neutral-900 hover:underline">
                        {r.title}
                      </Link>
                      <span className="text-xs text-neutral-600">
                        {counterparty === 'investee' ? v.investee.name : v.investor.name} · {formatDate(r.publishedAt)}
                        {r.version > 1 ? ` · v${r.version}` : ''}
                      </span>
                      <span className="text-xs text-neutral-500">
                        <Badge tone={toneFor.reportStatus[r.status]}>{titleCase(r.status)}</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardShell>
          )}
          <div className={wideClass}>
            <ChartCard
              kind="bar"
              title="Capital by transaction"
              description="For each of your transactions: capital deployed, principal repaid, outstanding exposure, and the verified stock valued at today's market price. ₦ millions."
              labels={perTxn.map((t) => t.label)}
              format="naira-millions"
              stats={[
                { key: 'deployed', label: 'Deployed', value: millions(totalOf('deployed')), change: monthOverMonth(sixMonths, 'deployedKobo'), changeLabel: 'vs last month' },
                { key: 'repaid', label: 'Repaid', value: millions(totalOf('repaid')), change: monthOverMonth(sixMonths, 'repaidKobo'), changeLabel: 'vs last month' },
                { key: 'outstanding', label: 'Outstanding', value: millions(totalOf('outstanding')), change: monthOverMonth(sixMonths, 'outstandingKobo'), changeLabel: 'vs last month' },
                { key: 'stockAtMarket', label: 'Stock at market', value: millions(totalOf('stockAtMarket')), change: null },
              ]}
              series={[
                { key: 'deployed', label: 'Deployed', color: CHART_COLORS[0], values: perTxn.map((t) => t.deployed) },
                { key: 'repaid', label: 'Repaid', color: CHART_COLORS[1], values: perTxn.map((t) => t.repaid) },
                { key: 'outstanding', label: 'Outstanding', color: CHART_COLORS[2], values: perTxn.map((t) => t.outstanding) },
                { key: 'stockAtMarket', label: 'Stock at market', color: CHART_COLORS[3], values: perTxn.map((t) => t.stockAtMarket) },
              ]}
            />
          </div>
        </div>
      </Container>

      <Container>
        <div id="transactions" />
        <ListTableCard
          title="Transactions"
          columns={columns}
          rows={pagedRows}
          empty={<EmptyState title="No transactions yet" description="Prudent adds transactions and assigns them to you." />}
          page={page}
          pageCount={pageCount}
          total={rows.length}
          totalLabel="transaction"
          hrefForPage={pageHref}
          rowMenu={Boolean(transactionHref)}
        />
      </Container>
    </>
  );
}
