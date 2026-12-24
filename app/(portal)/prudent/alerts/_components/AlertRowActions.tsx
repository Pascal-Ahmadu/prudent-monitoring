'use client';

import { useActionState, useState } from 'react';
import { CheckCircleIcon, HandRaisedIcon } from '@heroicons/react/24/outline';
import type { Alert } from '@/lib/domain/types';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm';
import { FormMessage } from '@/components/ui/form-message';
import { Modal } from '@/components/ui/modal';
import { TextareaField } from '@/components/ui/textarea';
import type { ActionState } from '@/lib/server/actions';
import { acknowledgeAlertAction, resolveAlertAction } from '@/app/(portal)/prudent/transactions/actions';

/**
 * Per-row controls for Prudent: "Acknowledge" (one click) and "Resolve",
 * which opens the spec modal asking for a resolution note that is stored on
 * the alert and audited. Resolved alerts show nothing.
 */
export function AlertRowActions({ alert, transactionLabel }: { alert: Alert; transactionLabel: string }) {
  const [open, setOpen] = useState(false);
  const [ack, ackAction, ackPending] = useActionState<ActionState, FormData>(acknowledgeAlertAction, {});
  const [res, resolveAction, resolvePending] = useActionState<ActionState, FormData>(resolveAlertAction, {});
  const formId = `resolve-${alert.id}`;
  // The note is validated as a bare string, so an empty one comes back as a root issue.
  const noteError = resolvePending ? undefined : (res.fieldErrors?.note ?? (res.issues?.some((i) => /Too small|>=1 characters/.test(i)) ? 'Required.' : undefined));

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
      <Button type="button" variant="tertiary" size="md" onClick={() => setOpen(true)} className="h-9 px-3">
        Resolve
      </Button>

      <Modal
        open={open && res.ok !== true}
        onClose={() => setOpen(false)}
        icon={CheckCircleIcon}
        title="Resolve alert"
        description={`Record how the "${alert.message}" alert on ${transactionLabel} was addressed. The note is kept on the alert and in the audit log.`}
        actions={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={resolvePending}>
              Cancel
            </Button>
            <Button type="submit" form={formId} disabled={resolvePending} aria-busy={resolvePending}>
              {resolvePending ? 'Resolving…' : 'Resolve alert'}
            </Button>
          </>
        }
      >
        <form id={formId} action={resolveAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="alertId" value={alert.id} />
          <input type="hidden" name="transactionId" value={alert.transactionId} />
          <TextareaField
            id={`${formId}-note`}
            name="note"
            label="Resolution note"
            placeholder="e.g. Investee delivered the remaining 20 MT on 18 Dec; verified on site."
            defaultValue={res.values?.note ?? ''}
            error={noteError}
            required
          />
          {!resolvePending && res.ok === false && !noteError ? <FormMessage message={res.message} issues={res.issues} /> : null}
        </form>
      </Modal>
    </div>
  );
}
