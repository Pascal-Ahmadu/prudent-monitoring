import type { Metadata } from 'next';
import { UserGroupIcon } from '@heroicons/react/24/outline';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { COMMODITY_LABEL, formatDate } from '@/lib/utils/format';
import { formatNairaCompact } from '@/lib/utils/money';

export const metadata: Metadata = { title: 'Access' };

/**
 * Investee access page: which investors can see which of this investee's
 * transactions, and exactly what that access covers. Access is granted by
 * Prudent when it assigns an investor; nothing here is editable.
 */
export default async function InvesteeAccess({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const session = await requireSession('investee');
  const { app } = await getServices();
  const dashboard = await app.getInvesteeDashboard(session);

  const columns: ListColumn[] = [
    { key: 'investor', header: 'Investor', sortable: true, className: 'w-[380px]' },
    { key: 'transaction', header: 'Transaction' },
    { key: 'deployed', header: 'Capital deployed', align: 'right' },
    { key: 'reports', header: 'Published reports', align: 'right' },
    { key: 'status', header: 'Access' },
  ];
  const rows: ListRow[] = dashboard.transactions.map((v) => ({
    id: v.transaction.id,
    name: v.investor.name,
    href: '/investee',
    sortValues: {
      investor: v.investor.name,
      transaction: v.transaction.commodity,
      deployed: v.transaction.capitalDeployedKobo,
      reports: v.reports.filter((r) => r.status === 'published').length,
      status: 'active',
    },
    cells: [
      <span key="i" className="flex items-center gap-3">
        <Avatar name={v.investor.name} />
        <TextWithSupport text={v.investor.name} support="Investor" />
      </span>,
      <TextWithSupport key="t" text={COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity} support={`${formatDate(v.transaction.startDate)} to ${formatDate(v.transaction.endDate)}`} />,
      <span key="d" className="tabular-nums text-neutral-600">
        {formatNairaCompact(v.transaction.capitalDeployedKobo)}
      </span>,
      <span key="r" className="tabular-nums text-neutral-600">
        {v.reports.filter((r) => r.status === 'published').length}
      </span>,
      <Badge key="s" tone="success">
        Active
      </Badge>,
    ],
  }));

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
        <Breadcrumbs home={{ href: '/investee', label: 'Overview' }} items={[{ label: 'Access' }]} />
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">Access</h1>
          <p className="text-base text-neutral-600">Who can see {dashboard.investee.name}&rsquo;s transactions, and what they see. Prudent grants access when it assigns an investor.</p>
        </div>
        </div>
      </Container>

      <Container>
        <ListTableCard
          title="Investors with access"
          columns={columns}
          rows={applySort(rows, sp)}
          empty={<EmptyState icon={UserGroupIcon} title="No investors yet" description="Prudent assigns an investor when a transaction is funded." />}
          page={1}
          pageCount={1}
          total={rows.length}
          totalLabel="investor"
          hrefForPage={() => '#'}
          rowMenu={false}
        />
      </Container>

    </>
  );
}
