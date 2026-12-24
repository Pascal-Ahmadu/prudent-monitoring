import type { Metadata } from 'next';
import { AlertsListPage } from '@/components/portal/AlertsListPage';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

export const metadata: Metadata = { title: 'Risks' };

export default async function InvesteeAlerts({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession('investee');
  const { app } = await getServices();
  const [alerts, views] = await Promise.all([app.listAlerts(session), app.listTransactions(session)]);
  return (
    <AlertsListPage
      basePath="/investee/alerts"
      homeHref="/investee"
      homeLabel="Overview"
      title="Risks"
      description="Risks Prudent's rules engine has raised on your transactions, and what Prudent recommends. Prudent resolves them once the cause is addressed."
      alerts={alerts}
      views={views}
      counterparty="investor"
      searchParams={searchParams}
      transactionHref={(id) => `/investee/transactions/${id}`}
    />
  );
}
