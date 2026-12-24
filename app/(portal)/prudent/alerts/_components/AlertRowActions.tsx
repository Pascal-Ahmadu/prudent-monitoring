'use client';

import { useActionState, useState, useTransition } from 'react';
import { CheckCircleIcon, ChatBubbleBottomCenterTextIcon, HandRaisedIcon, SparklesIcon } from '@heroicons/react/24/outline';
import type { Alert } from '@/lib/domain/types';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm';
import { FormMessage } from '@/components/ui/form-message';
import { Modal } from '@/components/ui/modal';
import { TextareaField } from '@/components/ui/textarea';
import type { ActionState } from '@/lib/server/actions';
import type { DraftKind } from '@/lib/ai/drafter';
import { acknowledgeAlertAction, recordRecommendationAction, resolveAlertAction } from '@/app/(portal)/prudent/transactions/actions';
import { draftAlertTextAction } from '../actions';

const requiredError = (res: ActionState, field: string, pending: boolean) =>
  pending ? undefined : (res.fieldErrors?.[field] ?? (res.issues?.some((i) => /Too small|>=1 characters/.test(i)) ? 'Required.' : undefined));

/**
 * "Draft with AI": asks the server for a draft of the given kind and hands
 * the text to the caller. Shows its own error line; the form stays usable
 * either way.
 */
function DraftButton({ alertId, kind, onDraft, disabled }: { alertId: string; kind: DraftKind; onDraft: (text: string) => void; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={disabled || pending}
        aria-busy={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await draftAlertTextAction(kind, alertId);
            if (res.ok && res.text) onDraft(res.text);
            else setError(res.message ?? 'AI drafting is not available right now.');
          })
        }
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-brand-50 bg-brand-50 px-3 text-sm font-semibold text-brand-700 shadow-xs hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <SparklesIcon className="h-5 w-5" aria-hidden />
        {pending ? 'Drafting…' : 'Draft with AI'}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-error-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Per-row controls for Prudent: Acknowledge (confirmed), Recommend (modal
 * with a note for the investor) and Resolve (modal with a resolution note).
 * Both modals offer an AI draft from the alert's facts that the analyst
 * edits before saving. Resolved alerts show nothing.
 */
export function AlertRowActions({ alert, transactionLabel, aiEnabled = false }: { alert: Alert; transactionLabel: string; aiEnabled?: boolean }) {
  const [openResolve, setOpenResolve] = useState(false);
  const [openRecommend, setOpenRecommend] = useState(false);
  const [note, setNote] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [ack, ackAction, ackPending] = useActionState<ActionState, FormData>(acknowledgeAlertAction, {});
  const [res, resolveAction, resolvePending] = useActionState<ActionState, FormData>(resolveAlertAction, {});
  const [rec, recommendAction, recommendPending] = useActionState<ActionState, FormData>(recordRecommendationAction, {});
  const resolveId = `resolve-${alert.id}`;
  const recommendId = `recommend-${alert.id}`;
  const noteError = requiredError(res, 'note', resolvePending);
  const recError = requiredError(rec, 'text', recommendPending);

  if (alert.status === 'resolved') return null;

  return (
    <div className="flex items-center justify-end gap-2 whitespace-nowrap">
      {alert.status === 'open' ? (
        <div>
          <ConfirmButton
            action={ackAction}
            fields={{ alertId: alert.id, transactionId: alert.transactionId }}
            title="Acknowledge this alert?"
            description={`You take ownership of the "${alert.message}" alert on ${transactionLabel}. It stays visible to the investor and investee until it is resolved with a note.`}
            confirmLabel="Acknowledge"
            tone="brand"
            icon={HandRaisedIcon}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {ackPending ? 'Saving…' : 'Acknowledge'}
          </ConfirmButton>
          {ack.ok === false ? (
            <p role="alert" className="mt-1 text-xs text-error-600">
              {ack.message}
            </p>
          ) : null}
        </div>
      ) : null}
      <Button type="button" variant="secondary" size="md" onClick={() => setOpenRecommend(true)} className="h-9 px-3">
        Recommend
      </Button>
      <Button type="button" variant="tertiary" size="md" onClick={() => setOpenResolve(true)} className="h-9 px-3">
        Resolve
      </Button>

      <Modal
        open={openRecommend && rec.ok !== true}
        onClose={() => setOpenRecommend(false)}
        icon={ChatBubbleBottomCenterTextIcon}
        title="Recommend to the investor"
        description={`What should the investor do about the "${alert.message}" alert on ${transactionLabel}? The note is shown to the investor and the investee next to the alert.`}
        actions={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpenRecommend(false)} disabled={recommendPending}>
              Cancel
            </Button>
            <Button type="submit" form={recommendId} disabled={recommendPending} aria-busy={recommendPending}>
              {recommendPending ? 'Saving…' : 'Record recommendation'}
            </Button>
          </>
        }
      >
        <form id={recommendId} action={recommendAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="alertId" value={alert.id} />
          <input type="hidden" name="transactionId" value={alert.transactionId} />
          <TextareaField
            id={`${recommendId}-text`}
            name="text"
            label="Recommendation"
            placeholder="e.g. Hold the next disbursement until the remaining 20 MT is delivered and verified on site."
            value={recommendation}
            onChange={(e) => setRecommendation(e.target.value)}
            error={recError}
            rows={5}
            required
          />
          {aiEnabled ? <DraftButton alertId={alert.id} kind="recommendation" onDraft={setRecommendation} disabled={recommendPending} /> : null}
          {!recommendPending && rec.ok === false && !recError ? <FormMessage message={rec.message} issues={rec.issues} /> : null}
        </form>
      </Modal>

      <Modal
        open={openResolve && res.ok !== true}
        onClose={() => setOpenResolve(false)}
        icon={CheckCircleIcon}
        title="Resolve alert"
        description={`Record how the "${alert.message}" alert on ${transactionLabel} was addressed. The note is kept on the alert and in the audit log.`}
        actions={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpenResolve(false)} disabled={resolvePending}>
              Cancel
            </Button>
            <Button type="submit" form={resolveId} disabled={resolvePending} aria-busy={resolvePending}>
              {resolvePending ? 'Resolving…' : 'Resolve alert'}
            </Button>
          </>
        }
      >
        <form id={resolveId} action={resolveAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="alertId" value={alert.id} />
          <input type="hidden" name="transactionId" value={alert.transactionId} />
          <TextareaField
            id={`${resolveId}-note`}
            name="note"
            label="Resolution note"
            placeholder="e.g. Investee delivered the remaining 20 MT on 18 Dec; verified on site."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            error={noteError}
            rows={5}
            required
          />
          {aiEnabled ? <DraftButton alertId={alert.id} kind="resolution" onDraft={setNote} disabled={resolvePending} /> : null}
          {!resolvePending && res.ok === false && !noteError ? <FormMessage message={res.message} issues={res.issues} /> : null}
        </form>
      </Modal>
    </div>
  );
}
