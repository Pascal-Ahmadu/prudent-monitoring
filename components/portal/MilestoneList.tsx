import type { ReactNode } from 'react';
import { FlagIcon } from '@heroicons/react/24/outline';
import type { Milestone } from '@/lib/domain/types';
import { Badge, toneFor } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDate } from '@/lib/utils/format';

export function MilestoneList({
  milestones,
  today,
  renderActions,
}: {
  milestones: Milestone[];
  /** YYYY-MM-DD, injected so overdue is computed consistently with the rules. */
  today: string;
  renderActions?: (m: Milestone) => ReactNode;
}) {
  if (milestones.length === 0) {
    return <EmptyState icon={FlagIcon} title="No milestones" description="Milestones set the expected timeline for the transaction." />;
  }
  return (
    <ul className="divide-y divide-neutral-200">
      {milestones.map((m) => {
        const overdue = m.status !== 'done' && m.dueDate < today;
        return (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-neutral-900">{m.title}</span>
              <span className="text-sm text-neutral-600">
                Due {formatDate(m.dueDate)}
                {m.expectedValue ? ` · ${m.expectedValue}` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {overdue ? <Badge tone="error">Overdue</Badge> : null}
              <Badge tone={toneFor.milestone[m.status]}>{m.status === 'done' ? 'Done' : 'Pending'}</Badge>
              {renderActions?.(m)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
