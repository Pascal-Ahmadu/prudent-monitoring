'use server';

/**
 * Portal-wide Prudent actions that are not tied to one transaction.
 */

import { revalidatePath } from 'next/cache';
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
