import { z } from 'zod';

/** Shape of the login form. Shared by the server action and its tests. */
export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Enter your password'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export interface LoginFormState {
  /** Field-level messages keyed by input name. */
  fieldErrors?: Partial<Record<keyof LoginInput, string>>;
  /** Form-level message (wrong credentials, outage). */
  message?: string;
  /** Echoed back so the email survives a failed submit. */
  email?: string;
}

export const INVALID_CREDENTIALS_MESSAGE = 'That email and password combination was not recognised.';

export function parseLoginForm(formData: FormData): { ok: true; data: LoginInput } | { ok: false; state: LoginFormState } {
  const raw = { email: String(formData.get('email') ?? ''), password: String(formData.get('password') ?? '') };
  const result = loginSchema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };

  const fieldErrors: LoginFormState['fieldErrors'] = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if ((key === 'email' || key === 'password') && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, state: { fieldErrors, email: raw.email } };
}
