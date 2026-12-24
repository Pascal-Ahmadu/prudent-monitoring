'use server';

/**
 * Portal-wide Prudent actions that are not tied to one transaction.
 */

import { revalidatePath } from 'next/cache';
import { type ActionState, formValues, stateFromError, str } from '@/lib/server/actions';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

/**
 * Header quick action ("zap"): run the same rule pass the six-hourly cron
 * runs, right now. Prudent only; the app layer audits it as 'system'.
 */
export async function runRiskCheckAction(): Promise<void> {
  await requireSession('prudent');
  const { app } = await getServices();
  await app.evaluateRisks();
  revalidatePath('/', 'layout');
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
