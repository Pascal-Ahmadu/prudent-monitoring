'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import type { LoginFormState } from '@/lib/auth/login-schema';
import { loginAction } from '../actions';

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginFormState, FormData>(loginAction, {});
  // Errors belong to the previous submission; hide them while a new one is in flight.
  const fieldErrors = pending ? undefined : state.fieldErrors;
  const message = pending ? undefined : state.message;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-5">
        <InputField
          id="email"
          name="email"
          type="email"
          label="Email"
          placeholder="Enter your email"
          autoComplete="email"
          defaultValue={state.email ?? ''}
          error={fieldErrors?.email}
          required
        />
        <InputField
          id="password"
          name="password"
          type="password"
          label="Password"
          placeholder="••••••••"
          autoComplete="current-password"
          error={fieldErrors?.password}
          hint="Access is granted by Prudent. Contact your relationship manager if you need credentials."
          required
        />
      </div>

      {message ? (
        <p role="alert" data-testid="login-error" className="rounded-lg border border-error-500/30 bg-error-500/5 px-3.5 py-2.5 text-sm text-error-600">
          {message}
        </p>
      ) : null}

      <Button type="submit" disabled={pending} aria-busy={pending} className="w-full">
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
