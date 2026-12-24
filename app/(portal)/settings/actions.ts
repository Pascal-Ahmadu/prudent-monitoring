'use server';

import { revalidatePath } from 'next/cache';
import { verifyPassword } from '@/lib/auth/password';
import { type ActionState, str } from '@/lib/server/actions';
import { getServices } from '@/lib/server/context';
import { requireSession, SESSION_COOKIE } from '@/lib/server/session';
import { cookies } from 'next/headers';

/** Lets a signed-in user change their own password after proving the current one. */
export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const current = String(formData.get('currentPassword') ?? '');
  const next = String(formData.get('newPassword') ?? '');
  const confirm = String(formData.get('confirmPassword') ?? '');

  const fieldErrors: Record<string, string> = {};
  if (!current) fieldErrors.currentPassword = 'Enter your current password';
  if (next.length < 8) fieldErrors.newPassword = 'Use at least 8 characters';
  if (next !== confirm) fieldErrors.confirmPassword = 'Passwords do not match';
  if (Object.keys(fieldErrors).length > 0) return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors };

  const { store, auth } = await getServices();
  const credential = await store.credentials.get(session.userId);
  if (!credential || !(await verifyPassword(current, credential.passwordHash))) {
    return { ok: false, message: 'Your current password was not recognised.', fieldErrors: { currentPassword: 'Incorrect password' } };
  }

  await auth.setPassword(session.userId, next);
  // Any other device signed in with the old password is signed out; this one stays.
  const revoked = await auth.revokeOtherSessions(session.userId, (await cookies()).get(SESSION_COOKIE)?.value);
  await store.auditLog.insert({
    id: `audit-${crypto.randomUUID()}`,
    actorUserId: session.userId,
    action: 'user.password_changed',
    entityType: 'user',
    entityId: session.userId,
    at: new Date().toISOString(),
    details: { via: str(formData, 'via') || 'settings' },
  });
  return { ok: true, message: revoked > 0 ? `Password updated. ${revoked} other session${revoked === 1 ? ' was' : 's were'} signed out.` : 'Password updated.' };
}

/** Updates the signed-in user's display name and email. The email must stay unique; it is the login identity. */
export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const firstName = str(formData, 'firstName');
  const lastName = str(formData, 'lastName');
  const email = str(formData, 'email').toLowerCase();
  const values = { firstName, lastName, email };

  const fieldErrors: Record<string, string> = {};
  if (!firstName) fieldErrors.firstName = 'Required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'Enter a valid email address.';
  if (Object.keys(fieldErrors).length > 0) return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors, values };

  const { store } = await getServices();
  const taken = (await store.users.where({ email })).some((u) => u.id !== session.userId);
  if (taken) return { ok: false, message: 'That email is already in use.', fieldErrors: { email: 'Already in use by another account.' }, values };

  const name = [firstName, lastName].filter(Boolean).join(' ');
  await store.users.update(session.userId, { name, email });
  await store.auditLog.insert({
    id: `audit-${crypto.randomUUID()}`,
    actorUserId: session.userId,
    action: 'user.profile_updated',
    entityType: 'user',
    entityId: session.userId,
    at: new Date().toISOString(),
    details: { name, email },
  });
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Profile saved.', values };
}
