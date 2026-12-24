import type { Metadata } from 'next';
import { PortfolioDashboard } from '@/components/portal/PortfolioDashboard';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

export const metadata: Metadata = { title: 'Portfolio' };

/** Investor home: the shared portfolio dashboard over the transactions this investor finances. */
export default async function InvestorHome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession('investor');
  const { app, store } = await getServices();
  const [dashboard, snapshots, fxRates, user] = await Promise.all([app.getInvestorDashboard(session), store.priceSnapshots.all(), store.fxRates.all(), store.users.get(session.userId)]);
  const n = dashboard.transactions.length;

  return (
    <PortfolioDashboard
      firstName={(user?.name ?? 'there').split(/\s+/)[0]}
      subtitle={`Here is how the ${n} transaction${n === 1 ? '' : 's'} ${dashboard.investor.name} finances stand`}
      views={dashboard.transactions}
      snapshots={snapshots}
      fxRates={fxRates}
      alertsHref="/investor/alerts"
      transactionHref={(id) => `/investor/transactions/${id}`}
      counterparty="investee"
      sp={await searchParams}
    />
  );
}
