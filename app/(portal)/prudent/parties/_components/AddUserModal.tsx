'use client';

import { useActionState, useState } from 'react';
import { ArrowPathIcon, ClipboardDocumentIcon, EnvelopeIcon, KeyIcon, UserPlusIcon } from '@heroicons/react/24/outline';
import type { Role } from '@/lib/domain/types';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { InputField } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import type { ActionState } from '@/lib/server/actions';
import { createUserAction } from '@/app/(portal)/prudent/actions';
import { humanizeFieldError } from '@/lib/utils/form-errors';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { useToast } from '@/components/ui/toast';


/** Readable temporary password: three words and a number, generated in the browser so Prudent sees it once. */
function temporaryPassword(): string {
  const words = ['Kano', 'Lagos', 'Abuja', 'Sesame', 'Harvest', 'Depot', 'Ledger', 'Cargo', 'Delta', 'Benue', 'Jos', 'Sokoto'];
  const pick = () => words[crypto.getRandomValues(new Uint32Array(1))[0] % words.length];
  const n = (crypto.getRandomValues(new Uint32Array(1))[0] % 90) + 10;
  return `${pick()}-${pick()}-${n}!`;
}

/**
 * "Add user" per the modal spec (user-plus icon, email field): creates a
 * login for a party, or a Prudent colleague when no party is given. The
 * temporary password is shown once and must be shared out of band.
 */
export function AddUserModal({
  role,
  partyId = null,
  partyName,
  variant = 'secondary',
  size = 'md',
  label = 'Add user',
}: {
  role: Role;
  partyId?: string | null;
  partyName?: string;
  variant?: 'primary' | 'secondary' | 'link';
  size?: 'md' | 'lg';
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(createUserAction, {});
  const [seen, setSeen] = useState<ActionState>(state);
  const [password, setPassword] = useState(() => temporaryPassword());
  const fresh = state !== seen;
  const errors = pending || !fresh ? undefined : state.fieldErrors;
  const values = fresh && state.ok === false ? state.values : undefined;
  const succeeded = fresh && state.ok === true;
  const formId = `add-user-${partyId ?? 'prudent'}`;
  const who = partyName ?? 'Prudent';

  const show = () => {
    setSeen(state);
    setPassword(temporaryPassword());
    setOpen(true);
  };
  const hide = () => {
    setSeen(state);
    setOpen(false);
  };

  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={show} className={variant === 'link' ? '' : 'h-9 px-3'}>
        {variant !== 'link' ? <UserPlusIcon className="h-4 w-4" aria-hidden /> : null}
        {label}
      </Button>

      <Modal
        open={open}
        onClose={hide}
        icon={UserPlusIcon}
        title={succeeded ? 'Login created' : `Add a user for ${who}`}
        description={
          succeeded
            ? state.message
            : role === 'prudent'
              ? 'A Prudent colleague with full monitoring access. They can change the temporary password in Settings.'
              : `They will see only ${who}'s transactions, published reports and alerts. Share the temporary password with them directly.`
        }
        actions={
          succeeded ? (
            <Button type="button" onClick={hide}>
              Done
            </Button>
          ) : (
            <>
              <Button type="button" variant="secondary" onClick={hide} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" form={formId} disabled={pending} aria-busy={pending}>
                {pending ? 'Creating…' : 'Create login'}
              </Button>
            </>
          )
        }
      >
        {succeeded ? null : (
          <form id={formId} action={formAction} noValidate className="flex flex-col gap-3">
            <input type="hidden" name="role" value={role} />
            <input type="hidden" name="partyId" value={partyId ?? ''} />
            <InputField id={`${formId}-name`} name="name" label="Full name" autoComplete="off" placeholder="e.g. Amina Bello" defaultValue={values?.name ?? ''} error={humanizeFieldError(errors?.name)} required />
            <InputField id={`${formId}-email`} name="email" type="email" label="Email" icon={EnvelopeIcon} autoComplete="off" placeholder="name@company.com" defaultValue={values?.email ?? ''} error={humanizeFieldError(errors?.email)} required />
            <div className="flex flex-col gap-1.5">
              <InputField id={`${formId}-password`} name="password" label="Temporary password" icon={KeyIcon} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors?.password} hint="At least 8 characters. Shown once; ask them to change it after signing in." required />
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => setPassword(temporaryPassword())} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
                  <ArrowPathIcon className="h-4 w-4" aria-hidden />
                  Generate another
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(password);
                      toast({ title: 'Temporary password copied', description: 'Share it with the person directly, not by email.', tone: 'info' });
                    } catch {
                      toast({ title: 'Could not copy', description: 'Select the password and copy it manually.', tone: 'error' });
                    }
                  }}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-600 hover:text-neutral-900"
                >
                  <ClipboardDocumentIcon className="h-4 w-4" aria-hidden />
                  Copy
                </button>
              </div>
            </div>
            <ActionFeedback state={state} pending={pending} />
            {!pending && fresh && state.ok === false && errors?.partyId ? <FormMessage message={errors.partyId} /> : null}
          </form>
        )}
      </Modal>
    </>
  );
}
