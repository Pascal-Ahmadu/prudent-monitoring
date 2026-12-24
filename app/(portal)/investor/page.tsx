import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { getServices } from '@/lib/server/context';
import { formatNairaCompact } from '@/lib/utils/money';

export const metadata: Metadata = { title: 'Investor portal' };

export default async function InvestorHome() {
  const session = await requireSession('investor');
  const { app } = await getServices();
  const dashboard = await app.getInvestorDashboard(session);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold text-neutral-900">{dashboard.investor.name}: portfolio</h1>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Capital deployed" value={formatNairaCompact(dashboard.summary.totalDeployedKobo)} />
        <Stat label="Principal repaid" value={formatNairaCompact(dashboard.summary.totalRepaidKobo)} />
        <Stat label="Outstanding exposure" value={formatNairaCompact(dashboard.summary.totalExposureKobo)} />
        <Stat label="Open alerts" value={String(dashboard.openAlerts.length)} />
      </dl>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-xs">
      <dt className="text-sm text-neutral-600">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold text-neutral-900">{value}</dd>
    </div>
  );
}
