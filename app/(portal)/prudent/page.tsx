import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { getServices } from '@/lib/server/context';

export const metadata: Metadata = { title: 'Prudent portal' };

export default async function PrudentHome() {
  const session = await requireSession('prudent');
  const { app } = await getServices();
  const transactions = await app.listTransactions(session);
  const openAlerts = (await app.listAlerts(session)).filter((a) => a.status !== 'resolved');

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold text-neutral-900">Monitoring overview</h1>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Stat label="Transactions" value={transactions.length} />
        <Stat label="Open alerts" value={openAlerts.length} />
        <Stat label="Investees" value={new Set(transactions.map((t) => t.investee.id)).size} />
      </dl>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-xs">
      <dt className="text-sm text-neutral-600">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold text-neutral-900">{value}</dd>
    </div>
  );
}
