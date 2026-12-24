import Link from 'next/link';
import type { TransactionView } from '@/lib/app/contract';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { COMMODITY_LABEL, formatPercent, formatVolume } from '@/lib/utils/format';
import { formatNairaCompact } from '@/lib/utils/money';

export function TransactionTable({
  views,
  basePath,
  showInvestor = true,
  showInvestee = true,
}: {
  views: TransactionView[];
  basePath: string;
  showInvestor?: boolean;
  showInvestee?: boolean;
}) {
  if (views.length === 0) {
    return <EmptyState title="No transactions yet" description="Transactions appear here once Prudent records them." />;
  }
  return (
    <Table>
      <THead>
        <tr>
          <Th>Commodity</Th>
          {showInvestee ? <Th>Investee</Th> : null}
          {showInvestor ? <Th>Investor</Th> : null}
          <Th className="text-right">Deployed</Th>
          <Th className="text-right">Outstanding</Th>
          <Th>Verified volume</Th>
          <Th>Deviation</Th>
          <Th>Alerts</Th>
        </tr>
      </THead>
      <TBody>
        {views.map((v) => {
          const open = v.alerts.filter((a) => a.status !== 'resolved');
          const dev = v.metrics.procurementDeviation;
          const devTone = dev === null ? 'neutral' : dev > v.transaction.deviationThreshold ? 'error' : 'success';
          return (
            <Tr key={v.transaction.id}>
              <Td>
                <Link href={`${basePath}/${v.transaction.id}`} className="font-medium text-brand-700 hover:underline">
                  {COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity}
                </Link>
                <div className="text-xs text-neutral-500">{v.transaction.sector}</div>
              </Td>
              {showInvestee ? <Td>{v.investee.name}</Td> : null}
              {showInvestor ? <Td>{v.investor.name}</Td> : null}
              <Td className="text-right tabular-nums">{formatNairaCompact(v.transaction.capitalDeployedKobo)}</Td>
              <Td className="text-right tabular-nums">{formatNairaCompact(v.metrics.outstandingPrincipalKobo)}</Td>
              <Td>
                {formatVolume(v.metrics.verifiedActualVolume, v.transaction.volumeUnit)}
                <span className="text-neutral-500"> / {formatVolume(v.transaction.expectedVolume, v.transaction.volumeUnit)}</span>
              </Td>
              <Td>
                <Badge tone={devTone}>{dev === null ? 'Not verified' : `${formatPercent(dev)} short`}</Badge>
              </Td>
              <Td>{open.length > 0 ? <Badge tone={open.some((a) => a.severity === 'high') ? 'error' : 'warning'}>{open.length} open</Badge> : <span className="text-neutral-400">None</span>}</Td>
            </Tr>
          );
        })}
      </TBody>
    </Table>
  );
}
