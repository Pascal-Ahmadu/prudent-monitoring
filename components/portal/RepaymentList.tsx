import { BanknotesIcon } from '@heroicons/react/24/outline';
import type { Repayment } from '@/lib/domain/types';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatDate } from '@/lib/utils/format';
import { formatNaira } from '@/lib/utils/money';

export function RepaymentList({ repayments, capitalDeployedKobo }: { repayments: Repayment[]; capitalDeployedKobo: number }) {
  if (repayments.length === 0) {
    return <EmptyState icon={BanknotesIcon} title="No repayments yet" description="Outstanding exposure equals the capital deployed until a repayment is recorded." />;
  }
  const sorted = [...repayments].sort((a, b) => (a.paidAt < b.paidAt ? -1 : 1));
  // Running balance after each repayment, computed once rather than mutated during render.
  const balances = sorted.reduce<number[]>((acc, r) => [...acc, (acc[acc.length - 1] ?? capitalDeployedKobo) - r.amountKobo], []);

  return (
    <Table>
      <THead>
        <tr>
          <Th>Date</Th>
          <Th className="text-right">Amount</Th>
          <Th className="text-right">Outstanding after</Th>
        </tr>
      </THead>
      <TBody>
        {sorted.map((r, i) => (
          <Tr key={r.id}>
            <Td>{formatDate(r.paidAt)}</Td>
            <Td className="text-right tabular-nums">{formatNaira(r.amountKobo)}</Td>
            <Td className="text-right tabular-nums text-neutral-600">{formatNaira(balances[i])}</Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
