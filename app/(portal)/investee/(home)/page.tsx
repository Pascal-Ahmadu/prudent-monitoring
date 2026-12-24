import type { Metadata } from 'next';
import { UserGroupIcon } from '@heroicons/react/24/outline';
import { CardShell } from '@/components/portal/CardShell';
import { PortfolioDashboard } from '@/components/portal/PortfolioDashboard';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

export const metadata: Metadata = { title: 'Overview' };

/** Investee home: the shared portfolio dashboard over this investee's own transactions, plus who can see them. */
export default async function InvesteeHome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession('investee');
  const { app, store } = await getServices();
  const [dashboard, snapshots, fxRates, user] = await Promise.all([app.getInvesteeDashboard(session), store.priceSnapshots.all(), store.fxRates.all(), store.users.get(session.userId)]);
  const n = dashboard.transactions.length;

  return (
    <PortfolioDashboard
      firstName={(user?.name ?? 'there').split(/\s+/)[0]}
      subtitle={`Here is how ${dashboard.investee.name}'s ${n} monitored transaction${n === 1 ? '' : 's'} stand`}
      views={dashboard.transactions}
      snapshots={snapshots}
      fxRates={fxRates}
      alertsHref="/investee/alerts"
      transactionHref={(id) => `/investee/transactions/${id}`}
      counterparty="investor"
      sp={await searchParams}
      thirdRowNarrow={
        <CardShell title="Who can see this" description="Investors with access to your transactions, granted by Prudent." className="lg:w-[282px] lg:shrink-0">
          {dashboard.investorsWithAccess.length === 0 ? (
            <EmptyState icon={UserGroupIcon} title="No investors yet" description="Prudent assigns an investor when a transaction is funded." />
          ) : (
            <ul className="divide-y divide-neutral-200">
              {dashboard.investorsWithAccess.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-5 py-3">
                  <Avatar name={i.name} size={36} />
                  <span className="flex flex-col">
                    <span className="text-sm font-medium text-neutral-900">{i.name}</span>
                    <span className="text-xs text-neutral-600">Sees published reports, metrics and alerts</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardShell>
      }
    />
  );
}
