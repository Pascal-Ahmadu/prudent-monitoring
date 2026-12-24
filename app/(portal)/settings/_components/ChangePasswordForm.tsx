'use client';

import { useActionState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { FormCard } from '@/components/ui/form-card';
import { FormMessage } from '@/components/ui/form-message';
import { InputField } from '@/components/ui/input';
import type { ActionState } from '@/lib/server/actions';
import { changePasswordAction } from '../actions';
import { ActionFeedback } from '@/components/ui/action-feedback';

/** Password card in the spec's form-card layout: current, new and confirm, footer with Cancel and Update password. */
export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(changePasswordAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  const errors = pending ? undefined : state.fieldErrors;

  return (
    <form ref={formRef} action={formAction} noValidate>
      <FormCard
        footer={
          <>
            <Button type="button" variant="secondary" size="md" disabled={pending} onClick={() => formRef.current?.reset()}>
              Cancel
            </Button>
            <Button type="submit" size="md" disabled={pending} aria-busy={pending}>
              {pending ? 'Updating…' : 'Update password'}
            </Button>
          </>
        }
      >
        <InputField id="currentPassword" name="currentPassword" type="password" label="Current password" autoComplete="current-password" error={errors?.currentPassword} required />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <InputField id="newPassword" name="newPassword" type="password" label="New password" autoComplete="new-password" hint="At least 8 characters." error={errors?.newPassword} required />
          <InputField id="confirmPassword" name="confirmPassword" type="password" label="Confirm new password" autoComplete="new-password" error={errors?.confirmPassword} required />
        </div>
        <ActionFeedback state={state} pending={pending} successTitle="Password updated" />
        {!pending && state.ok === false && state.fieldErrors ? <FormMessage message={state.message} /> : null}
      </FormCard>
    </form>
  );
}
