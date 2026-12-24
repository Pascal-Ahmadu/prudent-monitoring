import type { Metadata } from 'next';
import { ChartCard } from '@/components/charts/ChartCard';
import { CHART_COLORS } from '@/components/charts/palette';
import { CardShell } from '@/components/portal/CardShell';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { COMMODITIES, latestPrices, monthlyPriceSeries, monthsEndingAt } from '@/lib/domain/market-series';
import { MONTH_LABELS } from '@/lib/domain/timeline';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { COMMODITY_LABEL, formatDateTime, formatPercent } from '@/lib/utils/format';
import { formatNaira, formatNairaCompact } from '@/lib/utils/money';

export const metadata: Metadata = { title: 'Market' };

const MONTHS_SHOWN = 6;
const monthLabel = (ym: string) => MONTH_LABELS[Number(ym.slice(5, 7)) - 1];
const toThousands = (kobo: number) => kobo / 100 / 1000;
const toMillions = (kobo: number) => kobo / 100 / 1_000_000;

/**
 * Investor market page, all charts in the dashboard's 282/910 rows:
 *   Exchange rate      | Commodity prices (line, every tracked commodity)
 *   Exposure summary   | Market vs projected selling price per transaction (bar, ₦k per MT)
 *   FX trend (column)  | Verified stock valued at market vs at plan (bar, ₦m)
 * Everything is scoped to the transactions this investor finances.
 */
export default async function InvestorMarket() {
  const session = await requireSession('investor');
  const { app, store } = await getServices();
  const [views, snapshots, fxRates] = await Promise.all([app.listTransactions(session), store.priceSnapshots.all(), store.fxRates.all()]);
  const months = monthsEndingAt(new Date().toISOString(), MONTHS_SHOWN);
  const monthLabels = months.map(monthLabel);
  const priceSeries = monthlyPriceSeries(snapshots, fxRates, months);
  const latest = latestPrices(snapshots, fxRates);

  // USD/NGN: latest quote and the last rate stored in each month.
  const usdNgn = fxRates.filter((r) => r.base === 'USD' && r.quote === 'NGN').sort((a, b) => (a.fetchedAt < b.fetchedAt ? -1 : 1));
  const fxLatest = usdNgn[usdNgn.length - 1] ?? null;
  const fxMonthly = months.map((m) => {
    const inMonth = usdNgn.filter((r) => r.fetchedAt.slice(0, 7) === m);
    return inMonth.length ? inMonth[inMonth.length - 1].rate : null;
  });
  const fxPrev = usdNgn.length > 1 ? usdNgn[usdNgn.length - 2].rate : null;

  // Per-transaction exposure: market price vs projected selling price, and stock value at each.
  const perTxn = views.map((v) => {
    const market = v.marketPrice?.pricePerUnitKobo ?? null;
    const projected = v.transaction.projectedSellingPricePerUnitKobo;
    const vol = v.metrics.verifiedActualVolume;
    return {
      label: `${v.investee.name} · ${COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity}`,
      short: v.investee.name,
      marketK: market === null ? null : toThousands(market),
      projectedK: toThousands(projected),
      exposure: v.metrics.priceExposure,
      stockAtMarketM: v.metrics.marketValueOfStockKobo === null ? null : toMillions(v.metrics.marketValueOfStockKobo),
      stockAtPlanM: vol === null ? null : toMillions(vol * projected),
      simulated: v.marketPrice?.isSimulated ?? false,
      stale: v.marketPrice?.isStale ?? false,
    };
  });
  const below = perTxn.filter((t) => t.exposure !== null && t.exposure < 0);
  const worst = perTxn.filter((t) => t.exposure !== null).sort((a, b) => (a.exposure ?? 0) - (b.exposure ?? 0))[0];
  const stockAtMarket = perTxn.reduce((s, t) => s + (t.stockAtMarketM ?? 0), 0);
  const stockAtPlan = perTxn.reduce((s, t) => s + (t.stockAtPlanM ?? 0), 0);
  const myCommodities = COMMODITIES.filter((c) => views.some((v) => v.transaction.commodity === c));

  const rowClass = 'flex flex-col gap-6 lg:flex-row lg:items-stretch';
  const narrowClass = 'lg:w-[282px] lg:shrink-0';
  const wideClass = 'flex min-w-0 flex-1';

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
        <Breadcrumbs home={{ href: '/investor', label: 'Portfolio' }} items={[{ label: 'Market' }]} />
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">Market</h1>
          <p className="text-base text-neutral-600">The prices behind your exposure figures. Quotes are pulled every six hours and converted to naira at the stored USD/NGN rate.</p>
        </div>
        </div>
      </Container>

      {/* Row 1: exchange rate | commodity prices */}
      <Container>
        <div className={rowClass}>
          <CardShell title="Exchange rate" description="USD/NGN used to convert every quote." className={narrowClass}>
            <div className="flex flex-1 flex-col justify-center gap-3 px-5 py-4">
              <p className="text-[30px] font-semibold leading-[38px] text-neutral-900">{fxLatest ? `₦${fxLatest.rate.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : 'Not available'}</p>
              <p className="text-sm text-neutral-600">per US dollar</p>
              {fxLatest && fxPrev ? (
                <p className={`text-sm font-medium ${fxLatest.rate >= fxPrev ? 'text-red-600' : 'text-emerald-600'}`}>
                  {fxLatest.rate >= fxPrev ? '+' : ''}
                  {formatPercent((fxLatest.rate - fxPrev) / fxPrev)} vs previous quote
                </p>
              ) : null}
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-neutral-600">
                <dt>Source</dt>
                <dd className="text-neutral-900">{fxLatest?.source ?? 'Not available'}</dd>
                <dt>Updated</dt>
                <dd className="text-neutral-900">{fxLatest ? formatDateTime(fxLatest.fetchedAt) : 'Not available'}</dd>
              </dl>
            </div>
          </CardShell>
          <div className={wideClass}>
            <ChartCard
              title="Commodity prices"
              description="Latest stored market price per commodity in naira per tonne, month by month. Simulated series are indicative only and labelled."
              labels={monthLabels}
              format="naira-thousands"
              stats={latest.map((p) => ({
                key: p.commodity,
                label: `${COMMODITY_LABEL[p.commodity] ?? p.commodity}${p.isSimulated ? ' (simulated)' : ''}`,
                value: p.latestKobo === null ? 'Not available' : formatNairaCompact(p.latestKobo),
                change: p.change,
                changeLabel: 'vs previous quote',
              }))}
              series={COMMODITIES.map((c, i) => ({ key: c, label: COMMODITY_LABEL[c] ?? c, color: CHART_COLORS[i], values: priceSeries[c].map((k) => (k === null ? null : k / 100 / 1000)) }))}
            />
          </div>
        </div>
      </Container>

      {/* Row 2: exposure summary | market vs projected price */}
      <Container>
        <div className={rowClass}>
          <CardShell title="Price exposure" description="Where today's market price sits against each deal's projected selling price." className={narrowClass}>
            <div className="flex flex-1 flex-col justify-center gap-4 px-5 py-4">
              <div>
                <p className="text-[30px] font-semibold leading-[38px] text-neutral-900">{below.length}</p>
                <p className="text-sm text-neutral-600">
                  of {perTxn.length} transaction{perTxn.length === 1 ? '' : 's'} priced below plan
                </p>
              </div>
              {worst && worst.exposure !== null ? (
                <div className="flex flex-col gap-1 border-t border-neutral-200 pt-3">
                  <span className="text-xs text-neutral-500">Largest exposure</span>
                  <span className="text-sm font-medium text-neutral-900">{worst.short}</span>
                  <span className={`text-sm font-semibold ${worst.exposure < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {worst.exposure > 0 ? '+' : ''}
                    {formatPercent(worst.exposure)} vs projected
                  </span>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2 border-t border-neutral-200 pt-3">
                {myCommodities.map((c) => {
                  const p = latest.find((x) => x.commodity === c);
                  return (
                    <Badge key={c} tone={p?.isSimulated ? 'warning' : 'success'}>
                      {COMMODITY_LABEL[c] ?? c}: {p?.isSimulated ? 'simulated' : 'live'}
                    </Badge>
                  );
                })}
              </div>
            </div>
          </CardShell>
          <div className={wideClass}>
            <ChartCard
              kind="bar"
              title="Market vs projected selling price"
              description="For each transaction you finance: today's market price per tonne beside the selling price the deal was planned on. ₦ thousands per MT. A market bar shorter than its projected bar means the stock is worth less than planned."
              labels={perTxn.map((t) => t.label)}
              format="naira-thousands"
              stats={[
                { key: 'market', label: 'Market price', value: perTxn.length ? formatNaira(Math.round((perTxn.reduce((s, t) => s + (t.marketK ?? 0), 0) / Math.max(1, perTxn.filter((t) => t.marketK !== null).length)) * 1000 * 100)) : 'Not available', change: null },
                { key: 'projected', label: 'Projected price', value: perTxn.length ? formatNaira(Math.round((perTxn.reduce((s, t) => s + t.projectedK, 0) / perTxn.length) * 1000 * 100)) : 'Not available', change: null },
              ]}
              series={[
                { key: 'market', label: 'Market price', color: CHART_COLORS[0], values: perTxn.map((t) => t.marketK) },
                { key: 'projected', label: 'Projected price', color: CHART_COLORS[2], values: perTxn.map((t) => t.projectedK) },
              ]}
            />
          </div>
        </div>
      </Container>

      {/* Row 3: FX trend | stock value */}
      <Container>
        <div className={rowClass}>
          <div className={`flex ${narrowClass}`}>
            <ChartCard
              kind="column"
              compact
              title="USD/NGN trend"
              description="Last stored rate each month."
              labels={monthLabels}
              format="count"
              stats={[{ key: 'fx', label: 'Naira per USD', value: fxLatest ? fxLatest.rate.toLocaleString('en-US', { maximumFractionDigits: 0 }) : 'Not available', change: fxLatest && fxPrev ? (fxLatest.rate - fxPrev) / fxPrev : null, changeLabel: 'vs previous quote' }]}
              series={[{ key: 'fx', label: 'Naira per USD', color: CHART_COLORS[1], values: fxMonthly }]}
            />
          </div>
          <div className={wideClass}>
            <ChartCard
              kind="bar"
              title="Verified stock: at market vs at plan"
              description="Volume Prudent has verified, valued at today's market price and at the projected selling price. ₦ millions. Transactions with nothing verified yet show no bars."
              labels={perTxn.map((t) => t.label)}
              format="naira-millions"
              stats={[
                { key: 'stockAtMarket', label: 'At market', value: `₦${stockAtMarket.toFixed(0)}m`, change: stockAtPlan > 0 ? (stockAtMarket - stockAtPlan) / stockAtPlan : null, changeLabel: 'vs plan' },
                { key: 'stockAtPlan', label: 'At plan', value: `₦${stockAtPlan.toFixed(0)}m`, change: null },
              ]}
              series={[
                { key: 'stockAtMarket', label: 'At market', color: CHART_COLORS[3], values: perTxn.map((t) => t.stockAtMarketM) },
                { key: 'stockAtPlan', label: 'At plan', color: CHART_COLORS[4], values: perTxn.map((t) => t.stockAtPlanM) },
              ]}
            />
          </div>
        </div>
      </Container>
    </>
  );
}
