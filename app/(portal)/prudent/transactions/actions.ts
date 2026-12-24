'use server';

/**
 * Prudent-only server actions. Each one: verify the session, hand the work to
 * the application layer (which enforces access and validation again), map
 * errors to form state, and revalidate the pages that changed.
 */

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { CommodityCode } from '@/lib/domain/types';
import { type ActionState, formValues, optionalNumber, requiredNumber, stateFromError, str } from '@/lib/server/actions';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { nairaToKobo } from '@/lib/utils/money';

const txnPath = (id: string) => `/prudent/transactions/${id}`;

function revalidateTransaction(id: string) {
  revalidatePath(txnPath(id));
  revalidatePath('/prudent/transactions');
  revalidatePath('/prudent');
  revalidatePath('/prudent/alerts');
  revalidatePath('/prudent/audit');
}

/** Naira typed by a user → kobo, or NaN so the schema reports it. */
function nairaField(formData: FormData, key: string): number {
  const n = requiredNumber(formData, key);
  return Number.isFinite(n) && n >= 0 ? nairaToKobo(n) : Number.NaN;
}

/** Parallel metricLabel/metricValue rows: rows with both cells empty are dropped, half-filled rows are kept so validation reports them. */
function observedMetrics(formData: FormData): { label: string; value: string }[] {
  const labels = formData.getAll('metricLabel').map((v) => String(v).trim());
  const values = formData.getAll('metricValue').map((v) => String(v).trim());
  return labels.map((label, i) => ({ label, value: values[i] ?? '' })).filter((m) => m.label || m.value);
}

const TRANSACTION_FIELDS = [
  'investeeId',
  'investorId',
  'commodity',
  'sector',
  'startDate',
  'endDate',
  'capitalDeployedNaira',
  'expectedVolume',
  'volumeUnit',
  'procurementPriceNaira',
  'projectedSellingPriceNaira',
  'deviationThresholdPct',
] as const;

export async function createTransactionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const values = formValues(formData, TRANSACTION_FIELDS);
  let id: string;
  try {
    const { app } = await getServices();
    const threshold = optionalNumber(formData, 'deviationThresholdPct');
    const created = await app.createTransaction(session, {
      investeeId: str(formData, 'investeeId'),
      investorId: str(formData, 'investorId'),
      commodity: str(formData, 'commodity') as CommodityCode,
      sector: str(formData, 'sector'),
      startDate: str(formData, 'startDate'),
      endDate: str(formData, 'endDate'),
      capitalDeployedKobo: nairaField(formData, 'capitalDeployedNaira'),
      expectedVolume: requiredNumber(formData, 'expectedVolume'),
      volumeUnit: str(formData, 'volumeUnit') || 'MT',
      procurementPricePerUnitKobo: nairaField(formData, 'procurementPriceNaira'),
      projectedSellingPricePerUnitKobo: nairaField(formData, 'projectedSellingPriceNaira'),
      deviationThreshold: threshold === null ? undefined : threshold / 100,
    });
    id = created.id;
  } catch (e) {
    return stateFromError(e, values);
  }
  revalidateTransaction(id);
  // The detail page is not built yet; land on the list with the new row highlighted.
  redirect(`/prudent/transactions?created=${encodeURIComponent(id)}`);
}

export async function assignInvestorAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  try {
    const { app } = await getServices();
    await app.assignInvestor(session, transactionId, str(formData, 'investorId'));
  } catch (e) {
    return stateFromError(e);
  }
  revalidateTransaction(transactionId);
  return { ok: true, message: 'Investor reassigned.' };
}

export async function addMilestoneAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  const values = formValues(formData, ['title', 'dueDate', 'expectedValue']);
  try {
    const { app } = await getServices();
    await app.addMilestone(session, { transactionId, title: str(formData, 'title'), dueDate: str(formData, 'dueDate'), expectedValue: str(formData, 'expectedValue') || null });
  } catch (e) {
    return stateFromError(e, values);
  }
  revalidateTransaction(transactionId);
  return { ok: true, message: 'Milestone added.' };
}

export async function completeMilestoneAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  try {
    const { app } = await getServices();
    await app.completeMilestone(session, str(formData, 'milestoneId'));
  } catch (e) {
    return stateFromError(e);
  }
  revalidateTransaction(transactionId);
  return { ok: true };
}

export async function createDraftReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  const values = formValues(formData, ['title', 'narrative', 'verifiedActualVolume']);
  try {
    const { app } = await getServices();
    await app.createDraftReport(session, {
      transactionId,
      title: str(formData, 'title'),
      narrative: str(formData, 'narrative'),
      verifiedActualVolume: optionalNumber(formData, 'verifiedActualVolume'),
      observedMetrics: observedMetrics(formData),
    });
  } catch (e) {
    return stateFromError(e, values);
  }
  revalidateTransaction(transactionId);
  return { ok: true, message: 'Draft report created. Attach evidence, then verify and publish.' };
}

export async function updateDraftReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  const values = formValues(formData, ['title', 'narrative', 'verifiedActualVolume']);
  try {
    const { app } = await getServices();
    await app.updateDraftReport(session, str(formData, 'reportId'), {
      title: str(formData, 'title'),
      narrative: str(formData, 'narrative'),
      verifiedActualVolume: optionalNumber(formData, 'verifiedActualVolume'),
      observedMetrics: observedMetrics(formData),
    });
  } catch (e) {
    return stateFromError(e, values);
  }
  revalidateTransaction(transactionId);
  return { ok: true, message: 'Draft updated.' };
}

export async function verifyReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  try {
    const { app } = await getServices();
    await app.verifyReport(session, str(formData, 'reportId'));
  } catch (e) {
    return stateFromError(e);
  }
  revalidateTransaction(transactionId);
  return { ok: true, message: 'Report verified.' };
}

export async function publishReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  let raised = 0;
  try {
    const { app } = await getServices();
    const result = await app.publishReport(session, str(formData, 'reportId'));
    raised = result.alertsRaised.length;
  } catch (e) {
    return stateFromError(e);
  }
  revalidateTransaction(transactionId);
  revalidatePath('/investor');
  revalidatePath('/investee');
  return { ok: true, message: raised > 0 ? `Report published. ${raised} alert${raised === 1 ? '' : 's'} raised.` : 'Report published.' };
}

export async function amendReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  const values = formValues(formData, ['narrative', 'note']);
  try {
    const { app } = await getServices();
    await app.amendPublishedReport(session, str(formData, 'reportId'), { narrative: str(formData, 'narrative'), note: str(formData, 'note') });
  } catch (e) {
    return stateFromError(e, values);
  }
  revalidateTransaction(transactionId);
  return { ok: true, message: 'Report amended; a new version is recorded in its history.' };
}

export async function recordRepaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  const values = formValues(formData, ['amountNaira', 'paidOn']);
  try {
    const { app } = await getServices();
    const paidOn = str(formData, 'paidOn');
    await app.recordRepayment(session, {
      transactionId,
      amountKobo: nairaField(formData, 'amountNaira'),
      paidAt: paidOn ? `${paidOn}T12:00:00Z` : '',
    });
  } catch (e) {
    return stateFromError(e, values);
  }
  revalidateTransaction(transactionId);
  revalidatePath('/investor');
  revalidatePath('/investee');
  return { ok: true, message: 'Repayment recorded; outstanding exposure updated.' };
}

export async function recordRecommendationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  const values = formValues(formData, ['text', 'alertId']);
  try {
    const { app } = await getServices();
    await app.recordRecommendation(session, { transactionId, alertId: str(formData, 'alertId') || null, text: str(formData, 'text') });
  } catch (e) {
    return stateFromError(e, values);
  }
  revalidateTransaction(transactionId);
  revalidatePath('/investor');
  revalidatePath('/investee');
  return { ok: true, message: 'Recommendation recorded; visible to the investor and the investee.' };
}

export async function acknowledgeAlertAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  try {
    const { app } = await getServices();
    await app.acknowledgeAlert(session, str(formData, 'alertId'));
  } catch (e) {
    return stateFromError(e);
  }
  revalidateTransaction(transactionId);
  return { ok: true };
}

export async function resolveAlertAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession('prudent');
  const transactionId = str(formData, 'transactionId');
  const values = formValues(formData, ['note']);
  try {
    const { app } = await getServices();
    await app.resolveAlert(session, str(formData, 'alertId'), str(formData, 'note'));
  } catch (e) {
    return stateFromError(e, values);
  }
  revalidateTransaction(transactionId);
  return { ok: true, message: 'Alert resolved.' };
}
