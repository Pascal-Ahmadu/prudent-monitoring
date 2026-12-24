import Link from 'next/link';
import { ArrowDownIcon, EllipsisVerticalIcon } from '@heroicons/react/20/solid';
import type { TransactionView } from '@/lib/app/contract';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { COMMODITY_LABEL, formatPercent, formatVolume } from '@/lib/utils/format';
import { formatNairaCompact } from '@/lib/utils/money';

/**
 * Table per spec: white card, neutral-200 border, shadow-sm, 8px radius;
 * 44px header cells on neutral-50 with text-xs medium neutral-600 and a
 * sort arrow; 72px rows with a checkbox, a 40px avatar and text + supporting
 * text; a 64px footer with pagination.
 */
export function TransactionsTable({
  rows,
  page,
  pageCount,
  total,
  hrefForPage,
  detailPath,
}: {
  rows: TransactionView[];
  page: number;
  pageCount: number;
  total: number;
  hrefForPage: (page: number) => string;
  detailPath: (id: string) => string;
}) {
  return (
    <div className="relative -mx-4 overflow-hidden border-y border-neutral-200 bg-white shadow-sm sm:mx-0 sm:rounded-lg sm:border">
      {/* relative: absolutely positioned descendants (sr-only labels) must be contained by the scroll area, not the page. */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse">
          <thead>
            <tr className="h-11 border-b border-neutral-200 bg-neutral-50 text-left text-xs font-medium text-neutral-600">
              <th scope="col" className="w-[289px] px-6 py-3">
                <span className="flex items-center gap-3">
                  <input type="checkbox" aria-label="Select all" className="h-5 w-5 rounded-md border-neutral-300 text-brand-600 focus:ring-brand-100" />
                  <span className="flex items-center gap-1">
                    Investee <ArrowDownIcon className="h-4 w-4" aria-hidden />
                  </span>
                </span>
              </th>
              <th scope="col" className="px-6 py-3">
                Investor
              </th>
              <th scope="col" className="px-6 py-3">
                Commodity
              </th>
              <th scope="col" className="px-6 py-3 text-right">
                Deployed
              </th>
              <th scope="col" className="px-6 py-3 text-right">
                Outstanding
              </th>
              <th scope="col" className="px-6 py-3">
                Procurement
              </th>
              <th scope="col" className="px-6 py-3">
                Alerts
              </th>
              <th scope="col" className="w-16 px-6 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-16 text-center text-sm text-neutral-600">
                  No transactions match these filters.
                </td>
              </tr>
            ) : (
              rows.map((v) => {
                const open = v.alerts.filter((a) => a.status !== 'resolved');
                const dev = v.metrics.procurementDeviation;
                const short = dev !== null && dev > v.transaction.deviationThreshold;
                return (
                  <tr key={v.transaction.id} className="h-[72px] border-b border-neutral-200 last:border-b-0 hover:bg-neutral-50">
                    <td className="px-6 py-4">
                      <span className="flex items-center gap-3">
                        <input type="checkbox" aria-label={`Select ${v.investee.name}`} className="h-5 w-5 rounded-md border-neutral-300 text-brand-600 focus:ring-brand-100" />
                        <Avatar name={v.investee.name} />
                        <span className="flex flex-col">
                          <Link href={detailPath(v.transaction.id)} className="text-sm font-medium text-neutral-900 hover:underline">
                            {v.investee.name}
                          </Link>
                          <span className="text-sm text-neutral-600">{v.investee.sector}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-neutral-600">{v.investor.name}</td>
                    <td className="px-6 py-4 text-sm text-neutral-600">{COMMODITY_LABEL[v.transaction.commodity] ?? v.transaction.commodity}</td>
                    <td className="px-6 py-4 text-right text-sm tabular-nums text-neutral-600">{formatNairaCompact(v.transaction.capitalDeployedKobo)}</td>
                    <td className="px-6 py-4 text-right text-sm font-medium tabular-nums text-neutral-900">{formatNairaCompact(v.metrics.outstandingPrincipalKobo)}</td>
                    <td className="px-6 py-4">
                      <span className="flex flex-col">
                        <span className="text-sm text-neutral-900">
                          {formatVolume(v.metrics.verifiedActualVolume, v.transaction.volumeUnit)}
                          <span className="text-neutral-500"> of {formatVolume(v.transaction.expectedVolume, v.transaction.volumeUnit)}</span>
                        </span>
                        <span className="text-sm">
                          {dev === null ? (
                            <span className="text-neutral-500">Not yet verified</span>
                          ) : (
                            <Badge tone={short ? 'error' : 'success'}>{short ? `${formatPercent(dev)} short` : 'On target'}</Badge>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {open.length > 0 ? (
                        <Badge tone={open.some((a) => a.severity === 'high') ? 'error' : 'warning'}>
                          {open.length} open
                        </Badge>
                      ) : (
                        <Badge tone="success">Clear</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link href={detailPath(v.transaction.id)} aria-label={`Open ${v.investee.name}`} className="inline-grid h-8 w-8 place-items-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700">
                        <EllipsisVerticalIcon className="h-5 w-5" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <nav aria-label="Pagination" className="flex h-16 items-center justify-between border-t border-neutral-200 px-6">
        <PageLink href={hrefForPage(page - 1)} disabled={page <= 1}>
          Previous
        </PageLink>
        <span className="text-sm text-neutral-700">
          Page {page} of {Math.max(1, pageCount)}
          <span className="text-neutral-500"> · {total} transaction{total === 1 ? '' : 's'}</span>
        </span>
        <PageLink href={hrefForPage(page + 1)} disabled={page >= pageCount}>
          Next
        </PageLink>
      </nav>
    </div>
  );
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: string }) {
  const cls = 'inline-flex h-9 items-center rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-semibold text-neutral-700 shadow-xs';
  if (disabled) {
    return (
      <span aria-disabled className={`${cls} cursor-not-allowed opacity-50`}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={`${cls} hover:bg-neutral-50`}>
      {children}
    </Link>
  );
}
