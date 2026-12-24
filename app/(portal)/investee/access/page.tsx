import type { Metadata } from 'next';
import { CheckCircleIcon, EyeSlashIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { applySort } from '@/components/portal/sort';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { FormSection } from '@/components/ui/form-card';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { COMMODITY_LABEL, formatDate } from '@/lib/utils/format';
import { formatNairaCompact } from '@/lib/utils/money';

export const metadata: Metadata = { title: 'Access' };

const CAN_SEE = ['Published monitoring reports and their evidence', 'Capital deployed, repayments and outstanding exposure', 'Procurement metrics once Prudent verifies them', 'Risk alerts and Prudent’s recommendations'];
const CANNOT_SEE = ['Draft or unverified reports', 'Transactions financed by other investors', 'Your users or sign-in details'];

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
      <TextWithSupport key="t" text={COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity} support={`${formatDate(v.transaction.startDate)} – ${formatDate(v.transaction.endDate)}`} />,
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
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">Access</h1>
          <p className="text-base text-neutral-600">Who can see {dashboard.investee.name}&rsquo;s transactions, and what they see. Prudent grants access when it assigns an investor.</p>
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

      <Container>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <FormSection title="What investors can see" description="Shared automatically from the monitoring record.">
            <ul className="flex flex-col gap-3 rounded-xl bg-white p-6 shadow-sm ring-1 ring-neutral-200/60">
              {CAN_SEE.map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm text-neutral-700">
                  <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </FormSection>
          <FormSection title="What stays private" description="Never shown to investors or other investees.">
            <ul className="flex flex-col gap-3 rounded-xl bg-white p-6 shadow-sm ring-1 ring-neutral-200/60">
              {CANNOT_SEE.map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm text-neutral-700">
                  <EyeSlashIcon className="mt-0.5 h-5 w-5 shrink-0 text-neutral-400" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </FormSection>
        </div>
      </Container>
    </>
  );
}
