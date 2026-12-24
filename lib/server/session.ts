/**
 * Session access for server components and actions (the DAL of the auth
 * guide). Reads the HttpOnly cookie, resolves it through the AuthService,
 * and memoises per request. Pages call requireSession(role) close to their
 * data, never only in a layout.
 */

import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Role, Session } from '@/lib/domain/types';
import { getServices } from './context';

export const SESSION_COOKIE = 'pm_session';

export const HOME_BY_ROLE: Record<Role, string> = {
  prudent: '/prudent',
  investor: '/investor',
  investee: '/investee',
};

export const homeFor = (role: Role) => HOME_BY_ROLE[role];

export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const { auth } = await getServices();
  return auth.authenticate(token);
});

/** Redirects to /login when unauthenticated, or to the user's own portal when the role does not match. */
export async function requireSession(role?: Role): Promise<Session> {
  const session = await getSession();
  if (!session) redirect('/login');
  if (role && session.role !== role) redirect(homeFor(session.role));
  return session;
}

export async function setSessionCookie(token: string, expiresAt: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(expiresAt),
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
