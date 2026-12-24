'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { PlusIcon } from '@heroicons/react/20/solid';
import { BuildingOffice2Icon, UserPlusIcon } from '@heroicons/react/24/outline';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { InputField } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import type { ActionState } from '@/lib/server/actions';
import { createInvesteeAction, createInvestorAction } from '@/app/(portal)/prudent/actions';

const humanize = (m?: string) => (m && /Too small|>=1 characters/.test(m) ? 'Required.' : m);

/**
 * "Add investee" / "Add investor" per the modal spec: user-plus featured
 * icon, title + supporting text, stacked 44px fields, an "Add another" link
 * and Cancel / primary actions. The primary button saves and closes;
 * "Add another" saves, keeps the modal open and clears the form for the
 * next party. The list behind refreshes either way.
 */
export function AddPartyModal({ kind, size = 'md' }: { kind: 'investee' | 'investor'; size?: 'md' | 'lg' }) {
  const [open, setOpen] = useState(false);
  const action = kind === 'investee' ? createInvesteeAction : createInvestorAction;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const [keepOpen, setKeepOpen] = useState(false);
  // Results seen before the modal was (re)opened are stale and must not close it or show a note.
  const [seen, setSeen] = useState<ActionState>(state);
  const fresh = state !== seen;
  const succeeded = fresh && state.ok === true;
  const visible = open && !(succeeded && !keepOpen);
  const errors = pending || !fresh ? undefined : state.fieldErrors;
  const values = fresh && state.ok === false ? state.values : undefined;
  const formId = `add-${kind}-form`;
  const label = kind === 'investee' ? 'Add investee' : 'Add investor';

  // After a save that keeps the modal open, start the next party from a blank form.
  useEffect(() => {
    if (succeeded && keepOpen) formRef.current?.reset();
  }, [succeeded, keepOpen]);

  const show = () => {
    setSeen(state);
    setKeepOpen(false);
    setOpen(true);
  };
  const hide = () => {
    setSeen(state);
    setOpen(false);
  };

  return (
    <>
      <Button type="button" size={size} onClick={show}>
        <PlusIcon className="h-5 w-5" aria-hidden />
        {label}
      </Button>

      <Modal
        open={visible}
        onClose={hide}
        icon={UserPlusIcon}
        title={label}
        description={
          kind === 'investee'
            ? 'An investee is a business whose transaction Prudent monitors. Its users only ever see their own transactions.'
            : 'An investor funds transactions and sees the ones it finances, including published reports and alerts.'
        }
        actions={
          <>
            <Button type="button" variant="secondary" onClick={hide} disabled={pending}>
              {succeeded ? 'Done' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              form={formId}
              disabled={pending}
              aria-busy={pending}
              onClick={() => setKeepOpen(false)}
            >
              {pending ? 'Saving…' : label}
            </Button>
          </>
        }
      >
        <form id={formId} ref={formRef} action={formAction} noValidate className="flex flex-col gap-3">
          <InputField
            id={`${formId}-name`}
            name="name"
            label="Name"
            icon={BuildingOffice2Icon}
            placeholder={kind === 'investee' ? 'e.g. Alpha Commodities Ltd' : 'e.g. Ark Capital Fund II'}
            defaultValue={values?.name ?? ''}
            error={humanize(errors?.name)}
            required
          />
          {kind === 'investee' ? (
            <InputField id={`${formId}-sector`} name="sector" label="Sector" placeholder="e.g. Agriculture" defaultValue={values?.sector ?? ''} error={humanize(errors?.sector)} required />
          ) : null}
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setKeepOpen(true);
              formRef.current?.requestSubmit();
            }}
            className="inline-flex items-center gap-2 self-start text-sm font-semibold text-brand-700 hover:text-brand-800 disabled:text-neutral-400"
          >
            <PlusIcon className="h-5 w-5" aria-hidden />
            Add another
          </button>
          {!pending && fresh && state.ok === false && !errors ? <FormMessage message={state.message} issues={state.issues} /> : null}
          {!pending && succeeded ? <FormMessage tone="success" message={state.message} /> : null}
        </form>
      </Modal>
    </>
  );
}
