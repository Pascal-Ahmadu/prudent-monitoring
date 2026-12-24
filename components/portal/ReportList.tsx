import type { ReactNode } from 'react';
import { DocumentTextIcon, PaperClipIcon } from '@heroicons/react/24/outline';
import type { Evidence, MonitoringReport, ReportEvent } from '@/lib/domain/types';
import { Badge, toneFor } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { formatBytes, formatDateTime, formatVolume, titleCase } from '@/lib/utils/format';


export function ReportList({
  reports,
  evidence,
  history = {},
  volumeUnit,
  evidenceHref,
  renderActions,
  emptyDescription = 'Published monitoring reports and their evidence appear here.',
}: {
  reports: MonitoringReport[];
  evidence: Evidence[];
  /** Report id → events, when the caller wants history shown. */
  history?: Record<string, ReportEvent[]>;
  volumeUnit: string;
  /** Builds a download link for an evidence row. */
  evidenceHref?: (e: Evidence) => string;
  renderActions?: (r: MonitoringReport) => ReactNode;
  emptyDescription?: string;
}) {
  if (reports.length === 0) {
    return <EmptyState icon={DocumentTextIcon} title="No monitoring reports" description={emptyDescription} />;
  }
  const sorted = [...reports].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return (
    <ul className="divide-y divide-neutral-200">
      {sorted.map((r) => {
        const files = evidence.filter((e) => e.reportId === r.id);
        const events = history[r.id] ?? [];
        return (
          <li key={r.id} className="flex flex-col gap-3 px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-neutral-900">{r.title}</span>
                  <Badge tone={toneFor.reportStatus[r.status]}>{titleCase(r.status)}</Badge>
                  {r.version > 1 ? <Badge tone="neutral">v{r.version}</Badge> : null}
                </div>
                <p className="text-sm text-neutral-700">{r.narrative}</p>
                {r.observedMetrics.length > 0 ? (
                  <p className="text-xs text-neutral-600">{r.observedMetrics.map((o) => `${o.label}: ${o.value}`).join(' · ')}</p>
                ) : null}
                <p className="text-xs text-neutral-500">
                  Verified volume: <span className="text-neutral-800">{formatVolume(r.verifiedActualVolume, volumeUnit)}</span> · Created{' '}
                  {formatDateTime(r.createdAt)}
                  {r.publishedAt ? ` · Published ${formatDateTime(r.publishedAt)}` : r.verifiedAt ? ` · Verified ${formatDateTime(r.verifiedAt)}` : ''}
                </p>
              </div>
              {renderActions ? <div className="flex flex-wrap items-center gap-2">{renderActions(r)}</div> : null}
            </div>

            {files.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {files.map((e) => {
                  const inner = (
                    <>
                      <PaperClipIcon className="h-4 w-4" aria-hidden />
                      {e.fileName}
                      <span className="text-neutral-500">{formatBytes(e.sizeBytes)}</span>
                    </>
                  );
                  const cls = 'inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs text-neutral-800';
                  return (
                    <li key={e.id}>
                      {evidenceHref ? (
                        <a href={evidenceHref(e)} className={`${cls} hover:bg-neutral-100`} target="_blank" rel="noreferrer">
                          {inner}
                        </a>
                      ) : (
                        <span className={cls}>{inner}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : null}

            {events.length > 0 ? (
              <ol className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                {events.map((ev) => (
                  <li key={ev.id}>
                    <span className="font-medium text-neutral-700">{titleCase(ev.type)}</span> {formatDateTime(ev.at)}
                    {ev.note ? `: ${ev.note}` : ''}
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
