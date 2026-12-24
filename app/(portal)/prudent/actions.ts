'use server';

/**
 * Portal-wide Prudent actions that are not tied to one transaction.
 */

import { revalidatePath } from 'next/cache';
import type { Role } from '@/lib/domain/types';
import { type ActionState, formValues, stateFromError, str } from '@/lib/server/actions';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

/**
 * Header quick action ("zap"): run the same rule pass the six-hourly cron
 * runs, right now. Prudent only; the app layer audits it as 'system'.
 */
export async function runRiskCheckAction(): Promise<ActionState> {
  await requireSession('prudent');
  try {
    const { app } = await getServices();
    const raised = await app.evaluateRisks();
    revalidatePath('/', 'layout');
    return { ok: true, message: raised.length === 0 ? 'No new alerts. Every rule is within tolerance.' : `${raised.length} new alert${raised.length === 1 ? '' : 's'} raised.` };
  } catch (e) {
    return stateFromError(e);
  }
}

function revalidateParties() {
  revalidatePath('/prudent/parties');
  revalidatePath('/prudent');
  revalidatePath('/prudent/transactions');
}

export async function createInvestorAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const values = formValues(formData, ['name']);
  try {
    const { app } = await getServices();
    const created = await app.createInvestor(session, { name: str(formData, 'name') });
    revalidateParties();
    return { ok: true, message: `${created.name} added as an investor.` };
  } catch (e) {
    return stateFromError(e, values);
  }
}

export async function createInvesteeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const values = formValues(formData, ['name', 'sector']);
  try {
    const { app } = await getServices();
    const created = await app.createInvestee(session, { name: str(formData, 'name'), sector: str(formData, 'sector') });
    revalidateParties();
    return { ok: true, message: `${created.name} added as an investee.` };
  } catch (e) {
    return stateFromError(e, values);
  }
}

const USER_FIELDS = ['name', 'email', 'role', 'partyId', 'password'] as const;

/**
 * Creates a portal login for a party (or a Prudent colleague) and sets its
 * temporary password. The app layer owns identity and party linkage; the
 * auth service owns the credential, so no password ever reaches a use case.
 */
export async function createUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const values = formValues(formData, USER_FIELDS);
  delete values.password;
  const password = str(formData, 'password');
  if (password.length < 8) return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors: { password: 'Use at least 8 characters.' }, values };
  try {
    const { app, auth } = await getServices();
    const user = await app.createUser(session, {
      email: str(formData, 'email'),
      name: str(formData, 'name'),
      role: str(formData, 'role') as Role,
      partyId: str(formData, 'partyId') || null,
    });
    await auth.setPassword(user.id, password);
    revalidateParties();
    revalidatePath('/settings');
    return { ok: true, message: `${user.name} can now sign in as ${user.email}. Share the temporary password with them directly and ask them to change it in Settings.` };
  } catch (e) {
    return stateFromError(e, values);
  }
}
