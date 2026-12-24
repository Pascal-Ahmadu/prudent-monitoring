import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { getServices } from '@/lib/server/context';
import { formatNairaCompact } from '@/lib/utils/money';

export const metadata: Metadata = { title: 'Investee portal' };

export default async function InvesteeHome() {
  const session = await requireSession('investee');
  const { app } = await getServices();
  const dashboard = await app.getInvesteeDashboard(session);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold text-neutral-900">{dashboard.investee.name}</h1>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Transactions" value={String(dashboard.transactions.length)} />
        <Stat label="Outstanding obligation" value={formatNairaCompact(dashboard.totalOutstandingKobo)} />
        <Stat label="Open alerts" value={String(dashboard.openAlerts.length)} />
        <Stat label="Investors with access" value={dashboard.investorsWithAccess.map((i) => i.name).join(', ') || 'None'} />
      </dl>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-xs">
      <dt className="text-sm text-neutral-600">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold text-neutral-900">{value}</dd>
    </div>
  );
}
