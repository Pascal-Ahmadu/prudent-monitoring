'use client';

import { useActionState } from 'react';
import { CheckCircleIcon } from '@heroicons/react/24/outline';
import { ConfirmButton } from '@/components/ui/confirm';
import type { ActionState } from '@/lib/server/actions';
import { completeMilestoneAction } from '../../actions';
import { ActionFeedback } from '@/components/ui/action-feedback';

/** "Mark done" for a pending milestone, behind a confirmation; clears any overdue alert on the next risk check. */
export function MilestoneActions({ milestoneId, transactionId, title }: { milestoneId: string; transactionId: string; title: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(completeMilestoneAction, {});
  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmButton
        action={action}
        fields={{ milestoneId, transactionId }}
        title="Mark milestone as done?"
        description={`"${title}" will be recorded as completed today. The next scheduled risk check stops treating it as overdue.`}
        confirmLabel="Mark done"
        tone="brand"
        icon={CheckCircleIcon}
        className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'Saving…' : 'Mark done'}
      </ConfirmButton>
      <ActionFeedback state={state} pending={pending} successTitle="Milestone marked done" />
    </div>
  );
}
