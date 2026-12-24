import type { Metadata } from 'next';
import { ChartCard } from '@/components/charts/ChartCard';
import { CHART_COLORS } from '@/components/charts/palette';
import { CardShell } from '@/components/portal/CardShell';
import { MarketPricePanel } from '@/components/portal/MarketPricePanel';
import { Container } from '@/components/ui/container';
import { COMMODITIES, latestPrices, monthlyPriceSeries, monthsEndingAt } from '@/lib/domain/market-series';
import { MONTH_LABELS } from '@/lib/domain/timeline';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { COMMODITY_LABEL, formatDateTime, formatPercent } from '@/lib/utils/format';
import { formatNairaCompact } from '@/lib/utils/money';

export const metadata: Metadata = { title: 'Market' };

const MONTHS_SHOWN = 6;
const monthLabel = (ym: string) => MONTH_LABELS[Number(ym.slice(5, 7)) - 1];

/**
 * Investor market page: the commodity price chart over every tracked
 * commodity, the stored USD/NGN rate, and one panel per commodity in the
 * investor's transactions showing the latest quote, its source and the
 * exposure it implies against each transaction's projected selling price.
 */
export default async function InvestorMarket() {
  const session = await requireSession('investor');
  const { app, store } = await getServices();
  const [views, snapshots, fxRates] = await Promise.all([app.listTransactions(session), store.priceSnapshots.all(), store.fxRates.all()]);
  const months = monthsEndingAt(new Date().toISOString(), MONTHS_SHOWN);
  const monthLabels = months.map(monthLabel);
  const priceSeries = monthlyPriceSeries(snapshots, fxRates, months);
  const latest = latestPrices(snapshots, fxRates);
  const usdNgn = [...fxRates].filter((r) => r.base === 'USD' && r.quote === 'NGN').sort((a, b) => (a.fetchedAt < b.fetchedAt ? 1 : -1))[0];
  const mine = views.filter((v, i, arr) => arr.findIndex((x) => x.transaction.commodity === v.transaction.commodity) === i);

  return (
    <>
      <Container>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">Market</h1>
          <p className="text-base text-neutral-600">
            Commodity prices behind the exposure figures. Quotes are pulled every six hours and converted at the stored USD/NGN rate
            {usdNgn ? ` (₦${usdNgn.rate.toLocaleString('en-US', { maximumFractionDigits: 0 })} per USD, ${formatDateTime(usdNgn.fetchedAt)})` : ''}.
          </p>
        </div>
      </Container>

      <Container>
        <ChartCard
          title="Commodity prices"
          description="Latest stored market price per commodity in naira per tonne. Simulated series are indicative only and labelled."
          labels={monthLabels}
          format="naira-thousands"
          stats={latest.map((p) => ({
            key: p.commodity,
            label: `${COMMODITY_LABEL[p.commodity] ?? p.commodity}${p.isSimulated ? ' (simulated)' : ''}`,
            value: p.latestKobo === null ? '—' : formatNairaCompact(p.latestKobo),
            change: p.change,
            changeLabel: 'vs previous quote',
          }))}
          series={COMMODITIES.map((c, i) => ({ key: c, label: COMMODITY_LABEL[c] ?? c, color: CHART_COLORS[i], values: priceSeries[c].map((k) => (k === null ? null : k / 100 / 1000)) }))}
        />
      </Container>

      <Container>
        <div className={`grid grid-cols-1 gap-6 ${mine.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
          {mine.map((v) => (
            <div key={v.transaction.commodity} className="flex flex-col gap-6">
              <MarketPricePanel commodity={v.transaction.commodity} price={v.marketPrice} unit={v.transaction.volumeUnit} />
              <CardShell title="Price exposure" description={`${COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity} transactions you finance, against their projected selling price.`}>
                <ul className="divide-y divide-neutral-200">
                  {views
                    .filter((x) => x.transaction.commodity === v.transaction.commodity)
                    .map((x) => (
                      <li key={x.transaction.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                        <span className="flex flex-col">
                          <span className="font-medium text-neutral-900">{x.investee.name}</span>
                          <span className="text-xs text-neutral-600">Projected {formatNairaCompact(x.transaction.projectedSellingPricePerUnitKobo)} / {x.transaction.volumeUnit}</span>
                        </span>
                        <span className={`font-semibold tabular-nums ${x.metrics.priceExposure === null ? 'text-neutral-500' : x.metrics.priceExposure < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                          {x.metrics.priceExposure === null ? '—' : `${x.metrics.priceExposure > 0 ? '+' : ''}${formatPercent(x.metrics.priceExposure)}`}
                        </span>
                      </li>
                    ))}
                </ul>
              </CardShell>
            </div>
          ))}
        </div>
      </Container>
    </>
  );
}
