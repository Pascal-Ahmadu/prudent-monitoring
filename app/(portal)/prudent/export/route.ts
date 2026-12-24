import { getServices } from '@/lib/server/context';
import { getSession } from '@/lib/server/session';
import { COMMODITY_LABEL } from '@/lib/utils/format';
import { koboToNaira } from '@/lib/utils/money';
import { inRange, matchesTransaction, parseListQuery, type Search } from '../transactions/_lib/query';

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

/**
 * CSV export for Prudent that respects the list page's state: the same
 * query parameters (view, search, parties, commodities, alert state, capital
 * range, date range) produce the same rows the screen shows, minus paging.
 */
export async function GET(request: Request): Promise<Response> {
  const session = await getSession();
  if (!session || session.role !== 'prudent') return new Response('Unauthorized', { status: 401 });

  const url = new URL(request.url);
  const sp: Search = {};
  for (const key of new Set(url.searchParams.keys())) {
    const all = url.searchParams.getAll(key);
    sp[key] = all.length > 1 ? all : all[0];
  }
  const query = parseListQuery(sp);

  const { app } = await getServices();
  const views = (await app.listTransactions(session)).filter((v) => matchesTransaction(query, v));
  const today = new Date().toISOString().slice(0, 10);
  const stamp = today;

  let body: string;
  let name: string;
  if (query.view === 'reports') {
    name = 'monitoring-reports';
    const rows = views
      .flatMap((v) => v.reports.map((r) => ({ v, r })))
      .filter(({ r }) => inRange(r.createdAt, query.from, query.to))
      .filter(({ r }) => !query.tab || r.status === query.tab)
      .map(({ v, r }) => [r.id, v.transaction.id, v.investee.name, v.investor.name, r.title, r.status, r.version, r.verifiedActualVolume, v.transaction.volumeUnit, r.createdAt, r.verifiedAt, r.publishedAt]);
    body = csv([['report_id', 'transaction_id', 'investee', 'investor', 'title', 'status', 'version', 'verified_volume', 'volume_unit', 'created_at', 'verified_at', 'published_at'], ...rows]);
  } else if (query.view === 'repayments') {
    name = 'repayments';
    const rows = views
      .flatMap((v) => {
        let balance = v.transaction.capitalDeployedKobo;
        return [...v.repayments]
          .sort((a, b) => (a.paidAt < b.paidAt ? -1 : 1))
          .map((r) => {
            balance -= r.amountKobo;
            return { v, r, after: Math.max(0, balance) };
          });
      })
      .filter(({ r }) => inRange(r.paidAt, query.from, query.to))
      .map(({ v, r, after }) => [r.id, v.transaction.id, v.investee.name, v.investor.name, r.paidAt.slice(0, 10), koboToNaira(r.amountKobo), koboToNaira(after)]);
    body = csv([['repayment_id', 'transaction_id', 'investee', 'investor', 'paid_on', 'amount_naira', 'outstanding_after_naira'], ...rows]);
  } else {
    name = 'transactions';
    const rows = views
      .filter((v) => inRange(v.transaction.startDate, query.from, query.to))
      .filter((v) => {
        if (query.tab === 'active') return v.transaction.endDate >= today;
        if (query.tab === 'closed') return v.transaction.endDate < today;
        if (query.tab === 'alerts') return v.alerts.some((a) => a.status !== 'resolved');
        return true;
      })
      .map((v) => [
        v.transaction.id,
        v.investee.name,
        v.investor.name,
        COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity,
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
      ]);
    body = csv([
      ['transaction_id', 'investee', 'investor', 'commodity', 'sector', 'start_date', 'end_date', 'capital_deployed_naira', 'principal_repaid_naira', 'outstanding_naira', 'expected_volume', 'verified_volume', 'volume_unit', 'procurement_deviation', 'open_alerts'],
      ...rows,
    ]);
  }

  return new Response(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="prudent-${name}-${stamp}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
