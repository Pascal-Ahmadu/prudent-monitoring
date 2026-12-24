import type { Metadata } from 'next';
import { AlertsListPage } from '@/components/portal/AlertsListPage';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

export const metadata: Metadata = { title: 'Alerts' };

export default async function InvestorAlerts({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession('investor');
  const { app } = await getServices();
  const [alerts, views] = await Promise.all([app.listAlerts(session), app.listTransactions(session)]);
  return (
    <AlertsListPage
      basePath="/investor/alerts"
      homeHref="/investor"
      homeLabel="Portfolio"
      title="Alerts"
      description="Risks Prudent's rules engine has raised on the transactions you finance, with Prudent's recommendation where one has been recorded."
      alerts={alerts}
      views={views}
      counterparty="investee"
      searchParams={searchParams}
      transactionHref={(id) => `/investor/transactions/${id}`}
    />
  );
}
