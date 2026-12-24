import Link from 'next/link';
import type { ReactNode } from 'react';
import { BellAlertIcon } from '@heroicons/react/24/outline';
import type { Alert, Recommendation } from '@/lib/domain/types';
import { Badge, toneFor } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDateTime, RULE_LABEL, titleCase } from '@/lib/utils/format';

export interface AlertListProps {
  alerts: Alert[];
  /** Recommendations to show under the alert they address. */
  recommendations?: Recommendation[];
  /** Optional label and link for the transaction an alert belongs to (cross-transaction lists). */
  transactionLabel?: (transactionId: string) => { label: string; href: string } | null;
  /** Optional per-alert controls (Prudent only). */
  renderActions?: (alert: Alert) => ReactNode;
  emptyTitle?: string;
}

export function AlertList({ alerts, recommendations = [], transactionLabel, renderActions, emptyTitle = 'No alerts' }: AlertListProps) {
  if (alerts.length === 0) {
    return <EmptyState icon={BellAlertIcon} title={emptyTitle} description="Alerts are raised automatically when a rule condition is met." />;
  }
  const sorted = [...alerts].sort((a, b) => (a.status === 'resolved') === (b.status === 'resolved') ? (a.createdAt < b.createdAt ? 1 : -1) : a.status === 'resolved' ? 1 : -1);

  return (
    <ul className="divide-y divide-neutral-200">
      {sorted.map((alert) => {
        const linked = recommendations.filter((r) => r.alertId === alert.id);
        const txn = transactionLabel?.(alert.transactionId) ?? null;
        return (
          <li key={alert.id} className="flex flex-col gap-3 px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-neutral-900">{RULE_LABEL[alert.rule] ?? titleCase(alert.rule)}</span>
                  <Badge tone={toneFor.severity[alert.severity]}>{titleCase(alert.severity)}</Badge>
                  <Badge tone={toneFor.alertStatus[alert.status]}>{titleCase(alert.status)}</Badge>
                  {txn ? (
                    <Link href={txn.href} className="text-sm text-brand-700 hover:underline">
                      {txn.label}
                    </Link>
                  ) : null}
                </div>
                <p className="text-sm text-neutral-700">{alert.message}</p>
                <p className="text-xs text-neutral-500">
                  Raised {formatDateTime(alert.createdAt)}
                  {alert.resolvedAt ? ` · Resolved ${formatDateTime(alert.resolvedAt)}` : ''}
                  {alert.resolutionNote ? ` · ${alert.resolutionNote}` : ''}
                </p>
              </div>
              {renderActions ? <div className="flex flex-wrap items-center gap-2">{renderActions(alert)}</div> : null}
            </div>
            {linked.length > 0 ? (
              <ul className="flex flex-col gap-2 border-l-2 border-brand-200 pl-3">
                {linked.map((r) => (
                  <li key={r.id} className="text-sm">
                    <span className="font-medium text-brand-700">Recommendation:</span> <span className="text-neutral-800">{r.text}</span>
                    <span className="block text-xs text-neutral-500">{formatDateTime(r.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
