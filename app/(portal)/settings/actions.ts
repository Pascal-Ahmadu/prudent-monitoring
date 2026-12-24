'use server';

import { verifyPassword } from '@/lib/auth/password';
import { type ActionState, str } from '@/lib/server/actions';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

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
  await store.auditLog.insert({
    id: `audit-${crypto.randomUUID()}`,
    actorUserId: session.userId,
    action: 'user.password_changed',
    entityType: 'user',
    entityId: session.userId,
    at: new Date().toISOString(),
    details: { via: str(formData, 'via') || 'settings' },
  });
  return { ok: true, message: 'Password updated.' };
}
