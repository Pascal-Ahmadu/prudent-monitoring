'use client';

import { useActionState, useRef, useState } from 'react';
import { EnvelopeIcon } from '@heroicons/react/24/outline';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FileDropzone } from '@/components/ui/file-dropzone';
import { FormCard } from '@/components/ui/form-card';
import { FormMessage } from '@/components/ui/form-message';
import { InputField } from '@/components/ui/input';
import type { ActionState } from '@/lib/server/actions';
import { updateProfileAction } from '../actions';

/**
 * Personal info card per spec: first/last name side by side, email with a
 * mail icon, then a 64px avatar beside the upload dropzone; footer with
 * Cancel and Save changes. Saving goes through a server action; Cancel
 * resets the fields to what is stored.
 */
export function ProfileForm({ firstName, lastName, email }: { firstName: string; lastName: string; email: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(updateProfileAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const errors = pending ? undefined : state.fieldErrors;
  const v = state.ok === false ? state.values : undefined;
  const displayName = [v?.firstName ?? firstName, v?.lastName ?? lastName].filter(Boolean).join(' ');

  return (
    <form ref={formRef} action={formAction} noValidate>
      <FormCard
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={pending}
              onClick={() => {
                formRef.current?.reset();
                setPreview(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="md" disabled={pending} aria-busy={pending}>
              {pending ? 'Saving…' : 'Save changes'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <InputField id="firstName" name="firstName" label="First name" autoComplete="given-name" defaultValue={v?.firstName ?? firstName} error={errors?.firstName} required />
          <InputField id="lastName" name="lastName" label="Last name" autoComplete="family-name" defaultValue={v?.lastName ?? lastName} error={errors?.lastName} />
        </div>
        <InputField id="email" name="email" type="email" label="Email" icon={EnvelopeIcon} autoComplete="email" defaultValue={v?.email ?? email} error={errors?.email} required />
        <div className="flex items-start gap-5">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
          ) : (
            <Avatar name={displayName || email} size={64} />
          )}
          <div className="min-w-0 flex-1">
            <FileDropzone
              name="avatar"
              accept="image/png,image/jpeg,image/gif,image/svg+xml"
              hint="SVG, PNG, JPG or GIF (max. 800×400px). Photos are kept on this device until file storage is enabled."
              onFile={(file) => {
                if (preview) URL.revokeObjectURL(preview);
                setPreview(file ? URL.createObjectURL(file) : null);
              }}
            />
          </div>
        </div>
        {!pending && state.message ? <FormMessage message={state.message} tone={state.ok ? 'success' : 'error'} /> : null}
      </FormCard>
    </form>
  );
}
