'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import type { ActionState } from '@/lib/server/actions';
import { Button } from './button';
import { Modal } from './modal';
import { useToast } from './toast';

/**
 * One place that decides how a server action's outcome is shown:
 * a success becomes a toast; a failure that is not a field-level validation
 * error opens an error modal that must be dismissed. Field errors stay
 * inline next to their inputs, so this ignores states that carry them.
 *
 * Mount it next to a form that uses useActionState and pass the state in.
 */
export function ActionFeedback({ state, pending, successTitle, children }: { state: ActionState; pending: boolean; successTitle?: string; children?: ReactNode }) {
  const toast = useToast();
  const toasted = useRef<ActionState>(state);
  // A failure shows until dismissed; dismissing remembers that exact state so it does not reopen.
  const [dismissed, setDismissed] = useState<ActionState | null>(null);
  const failure = !pending && state.ok === false && !state.fieldErrors && state !== dismissed ? state : null;

  useEffect(() => {
    if (pending || state === toasted.current) return;
    toasted.current = state;
    if (state.ok === true) {
      toast({ title: successTitle ?? state.message ?? 'Saved', description: successTitle ? state.message : undefined, tone: 'success' });
    }
  }, [state, pending, toast, successTitle]);

  return (
    <>
      {children}
      <ErrorModal open={failure !== null} onClose={() => setDismissed(state)} message={failure?.message} issues={failure?.issues} />
    </>
  );
}

/** Red-icon modal for anything that failed outright; closes to let the person try again. */
export function ErrorModal({ open, onClose, title = 'That did not work', message, issues }: { open: boolean; onClose: () => void; title?: string; message?: string; issues?: string[] }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={ExclamationTriangleIcon}
      iconTone="danger"
      title={title}
      description={
        <>
          {message ?? 'Something went wrong. Nothing was saved.'}
          {issues && issues.length > 0 ? (
            <ul className="mt-2 list-disc pl-4">
              {issues.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          ) : null}
        </>
      }
      actions={
        <Button type="button" onClick={onClose}>
          Close
        </Button>
      }
    />
  );
}

/** Fires one toast when mounted, for pages reached after a redirecting action (e.g. ?created=). */
export function FlashToast({ title, description, tone = 'success' }: { title: string; description?: string; tone?: 'success' | 'info' }) {
  const toast = useToast();
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    toast({ title, description, tone });
  }, [toast, title, description, tone]);
  return null;
}
