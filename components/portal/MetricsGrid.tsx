import type { TransactionView } from '@/lib/app/contract';
import { Stat } from '@/components/ui/card';
import { formatPercent, formatVolume } from '@/lib/utils/format';
import { formatNaira, formatNairaCompact } from '@/lib/utils/money';

/** The dynamically computed figures for one transaction. Same component for all three portals. */
export function MetricsGrid({ view }: { view: TransactionView }) {
  const { transaction: t, metrics: m } = view;
  const shortfall = m.procurementDeviation !== null && m.procurementDeviation > t.deviationThreshold;
  const exposureTone = m.priceExposure === null ? 'default' : m.priceExposure < -0.1 ? 'bad' : m.priceExposure < 0 ? 'warn' : 'default';

  return (
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Capital deployed" value={formatNairaCompact(t.capitalDeployedKobo)} hint={formatNaira(t.capitalDeployedKobo)} />
      <Stat label="Principal repaid" value={formatNairaCompact(m.totalRepaidKobo)} hint={formatNaira(m.totalRepaidKobo)} />
      <Stat label="Outstanding principal" value={formatNairaCompact(m.outstandingPrincipalKobo)} hint={formatNaira(m.outstandingPrincipalKobo)} />
      <Stat
        label="Verified procurement"
        value={formatVolume(m.verifiedActualVolume, t.volumeUnit)}
        hint={`Expected ${formatVolume(t.expectedVolume, t.volumeUnit)}`}
        tone={shortfall ? 'bad' : 'default'}
      />
      <Stat
        label="Procurement deviation"
        value={m.procurementDeviation === null ? 'Not available' : formatPercent(m.procurementDeviation)}
        hint={`Alert threshold ${formatPercent(t.deviationThreshold, 0)}`}
        tone={shortfall ? 'bad' : 'default'}
      />
      <Stat
        label="Projected gross margin"
        value={formatPercent(m.estimatedGrossMargin)}
        hint={`Buy ${formatNairaCompact(t.procurementPricePerUnitKobo)} → sell ${formatNairaCompact(t.projectedSellingPricePerUnitKobo)} per ${t.volumeUnit}`}
      />
      <Stat
        label="Price exposure"
        value={m.priceExposure === null ? 'Not available' : formatPercent(m.priceExposure)}
        hint="Market vs projected selling price"
        tone={exposureTone}
      />
      <Stat
        label="Market value of verified stock"
        value={m.marketValueOfStockKobo === null ? 'Not available' : formatNairaCompact(m.marketValueOfStockKobo)}
        hint={m.marketValueOfStockKobo === null ? 'Needs a verified volume and a market price' : formatNaira(m.marketValueOfStockKobo)}
      />
    </dl>
  );
}
