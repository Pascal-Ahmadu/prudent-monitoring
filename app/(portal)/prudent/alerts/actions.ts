'use server';

/**
 * AI drafting for alert triage. Prudent only. The model sees structured
 * facts about one alert and returns a draft; nothing is saved here. The
 * analyst edits the draft and submits it through the normal resolve or
 * recommend action, so the record always carries human-approved text.
 */

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { alertFacts, drafterFromEnv, DrafterUnavailableError, type DraftKind } from '@/lib/ai/drafter';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

export interface DraftResult {
  ok: boolean;
  text?: string;
  message?: string;
}

export async function draftAlertTextAction(kind: DraftKind, alertId: string): Promise<DraftResult> {
  const session = await requireSession('prudent');
  if (kind !== 'resolution' && kind !== 'recommendation') return { ok: false, message: 'Unknown draft type.' };

  const { env } = await getCloudflareContext({ async: true });
  const drafter = drafterFromEnv(env as { ANTHROPIC_API_KEY?: string; ANTHROPIC_MODEL?: string });
  if (!drafter) return { ok: false, message: 'AI drafting is not configured on this deployment.' };

  const { app, store } = await getServices();
  const alert = (await app.listAlerts(session)).find((a) => a.id === alertId);
  if (!alert) return { ok: false, message: 'That alert could not be found.' };
  const view = await app.getTransaction(session, alert.transactionId);

  try {
    const text = await drafter.draft({ kind, facts: alertFacts(alert, view, new Date().toISOString()) });
    await store.auditLog.insert({
      id: `audit-${crypto.randomUUID()}`,
      actorUserId: session.userId,
      action: 'ai.draft_created',
      entityType: 'alert',
      entityId: alert.id,
      at: new Date().toISOString(),
      details: { kind, transactionId: alert.transactionId, chars: text.length },
    });
    return { ok: true, text };
  } catch (e) {
    console.log(JSON.stringify({ event: 'ai.draft_caught', name: e instanceof Error ? e.name : typeof e, message: e instanceof Error ? e.message : String(e) }));
    if (!(e instanceof DrafterUnavailableError)) console.error(JSON.stringify({ event: 'ai.draft_action_failed', error: String(e), stack: e instanceof Error ? e.stack?.slice(0, 600) : undefined }));
    return { ok: false, message: e instanceof DrafterUnavailableError ? e.message : 'AI drafting is not available right now.' };
  }
}

/** Whether a drafter is configured, so the UI can show or hide the button. */
export async function aiDraftingEnabled(): Promise<boolean> {
  const { env } = await getCloudflareContext({ async: true });
  const key = (env as { ANTHROPIC_API_KEY?: string }).ANTHROPIC_API_KEY;
  return typeof key === 'string' && key.trim().length > 0;
}
