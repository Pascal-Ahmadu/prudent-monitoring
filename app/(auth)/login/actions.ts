'use server';

import { redirect } from 'next/navigation';
import { INVALID_CREDENTIALS_MESSAGE, type LoginFormState, parseLoginForm } from '@/lib/auth/login-schema';
import { getServices } from '@/lib/server/context';
import { clearSessionCookie, getSession, homeFor, SESSION_COOKIE, setSessionCookie } from '@/lib/server/session';
import { cookies } from 'next/headers';

export async function loginAction(_prev: LoginFormState | undefined, formData: FormData): Promise<LoginFormState> {
  const parsed = parseLoginForm(formData);
  if (!parsed.ok) return parsed.state;

  const { auth } = await getServices();
  const result = await auth.login(parsed.data.email, parsed.data.password);
  if (!result) return { message: INVALID_CREDENTIALS_MESSAGE, email: parsed.data.email };

  await setSessionCookie(result.token, result.expiresAt);
  redirect(homeFor(result.session.role));
}

export async function logoutAction(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token && (await getSession())) {
    const { auth } = await getServices();
    await auth.logout(token);
  }
  await clearSessionCookie();
  redirect('/login');
}
