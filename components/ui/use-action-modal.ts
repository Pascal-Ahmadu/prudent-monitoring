'use client';

import { useActionState, useState } from 'react';
import type { ActionState } from '@/lib/server/actions';

/**
 * A modal around a server action that can be opened again and again.
 * Results seen before the modal was (re)opened are stale: a fresh success
 * closes it, a fresh failure keeps it open with its field errors and echoed
 * values. Pending submissions hide the previous errors.
 */
export function useActionModal(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});
  const [seen, setSeen] = useState<ActionState>(state);
  const fresh = state !== seen;
  const succeeded = fresh && state.ok === true;
  const visible = open && !succeeded;
  const errors = pending || !fresh ? undefined : state.fieldErrors;
  const values = fresh && state.ok === false ? state.values : undefined;
  const message = !pending && fresh && state.ok === false && !errors ? state.message : undefined;
  const issues = !pending && fresh && state.ok === false && !errors ? state.issues : undefined;
  const show = () => {
    setSeen(state);
    setOpen(true);
  };
  const hide = () => {
    setSeen(state);
    setOpen(false);
  };
  return { visible, show, hide, state, formAction, pending, errors, values, message, issues, lastSuccess: succeeded ? state.message : undefined };
}

export type ActionModal = ReturnType<typeof useActionModal>;
