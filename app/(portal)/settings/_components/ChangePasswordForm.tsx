'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { InputField } from '@/components/ui/input';
import type { ActionState } from '@/lib/server/actions';
import { changePasswordAction } from '../actions';

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(changePasswordAction, {});
  const errors = pending ? undefined : state.fieldErrors;

  return (
    <form action={formAction} noValidate className="flex max-w-[360px] flex-col gap-5">
      <InputField id="currentPassword" name="currentPassword" type="password" label="Current password" autoComplete="current-password" error={errors?.currentPassword} required />
      <InputField id="newPassword" name="newPassword" type="password" label="New password" autoComplete="new-password" hint="At least 8 characters." error={errors?.newPassword} required />
      <InputField id="confirmPassword" name="confirmPassword" type="password" label="Confirm new password" autoComplete="new-password" error={errors?.confirmPassword} required />
      {!pending && state.message ? <FormMessage message={state.message} tone={state.ok ? 'success' : 'error'} /> : null}
      <div>
        <Button type="submit" size="md" disabled={pending} aria-busy={pending}>
          {pending ? 'Updating…' : 'Update password'}
        </Button>
      </div>
    </form>
  );
}
