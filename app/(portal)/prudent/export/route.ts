import { getServices } from '@/lib/server/context';
import { getSession } from '@/lib/server/session';
import { koboToNaira } from '@/lib/utils/money';

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV export of the transactions visible to the caller (Prudent: all). Behind the dashboard's Export button. */
export async function GET(): Promise<Response> {
  const session = await getSession();
  if (!session || session.role !== 'prudent') return new Response('Unauthorized', { status: 401 });

  const { app } = await getServices();
  const views = await app.listTransactions(session);
  const header = [
    'transaction_id',
    'investee',
    'investor',
    'commodity',
    'sector',
    'start_date',
    'end_date',
    'capital_deployed_naira',
    'principal_repaid_naira',
    'outstanding_naira',
    'expected_volume',
    'verified_volume',
    'volume_unit',
    'procurement_deviation',
    'open_alerts',
  ];
  const lines = views.map((v) =>
    [
      v.transaction.id,
      v.investee.name,
      v.investor.name,
      v.transaction.commodity,
      v.transaction.sector,
      v.transaction.startDate,
      v.transaction.endDate,
      koboToNaira(v.transaction.capitalDeployedKobo),
      koboToNaira(v.metrics.totalRepaidKobo),
      koboToNaira(v.metrics.outstandingPrincipalKobo),
      v.transaction.expectedVolume,
      v.metrics.verifiedActualVolume,
      v.transaction.volumeUnit,
      v.metrics.procurementDeviation,
      v.alerts.filter((a) => a.status !== 'resolved').length,
    ]
      .map(csvCell)
      .join(','),
  );
  const body = [header.join(','), ...lines].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="prudent-transactions-${stamp}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
