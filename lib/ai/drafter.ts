/**
 * AI drafting port and its Anthropic adapter.
 *
 * The model only ever sees structured facts about one alert and writes a
 * short draft for a human to edit; nothing it produces is stored until the
 * analyst submits the form. The port keeps the model swappable and testable:
 * tests use `fakeDrafter`, the app uses `anthropicDrafter` over fetch (no SDK,
 * so it runs unchanged on Cloudflare Workers).
 */

import type { TransactionView } from '@/lib/app/contract';
import type { Alert } from '@/lib/domain/types';
import { COMMODITY_LABEL, formatDate, formatDateTime, formatPercent, formatVolume, RULE_LABEL } from '@/lib/utils/format';
import { formatNaira } from '@/lib/utils/money';

export type DraftKind = 'resolution' | 'recommendation';

export interface DraftRequest {
  kind: DraftKind;
  facts: string;
}

export interface Drafter {
  draft(request: DraftRequest): Promise<string>;
}

export class DrafterUnavailableError extends Error {
  constructor(message = 'AI drafting is not available right now.') {
    super(message);
    this.name = 'DrafterUnavailableError';
  }
}

/** The structured facts the model is allowed to see for one alert. */
export function alertFacts(alert: Alert, view: TransactionView, now: string): string {
  const t = view.transaction;
  const m = view.metrics;
  const price = view.marketPrice;
  const lines = [
    `Today: ${formatDate(now)}`,
    `Alert rule: ${RULE_LABEL[alert.rule] ?? alert.rule} (${alert.severity} severity, status ${alert.status}, raised ${formatDateTime(alert.createdAt)})`,
    `Alert message: ${alert.message}`,
    `Investee: ${view.investee.name} (${view.investee.sector})`,
    `Investor: ${view.investor.name}`,
    `Commodity: ${COMMODITY_LABEL[t.commodity] ?? t.commodity}; transaction runs ${formatDate(t.startDate)} to ${formatDate(t.endDate)}`,
    `Capital deployed: ${formatNaira(t.capitalDeployedKobo)}; repaid: ${formatNaira(m.totalRepaidKobo)}; outstanding: ${formatNaira(m.outstandingPrincipalKobo)}`,
    `Expected volume: ${formatVolume(t.expectedVolume, t.volumeUnit)}; verified volume: ${formatVolume(m.verifiedActualVolume, t.volumeUnit)}; procurement deviation: ${m.procurementDeviation === null ? 'not verified yet' : formatPercent(m.procurementDeviation)} (threshold ${formatPercent(t.deviationThreshold)})`,
    `Projected selling price: ${formatNaira(t.projectedSellingPricePerUnitKobo)} per ${t.volumeUnit}; market price: ${price ? `${formatNaira(price.pricePerUnitKobo)} per ${price.unit} from ${price.source}${price.isSimulated ? ' (simulated, not market data)' : ''}${price.isStale ? ' (stale)' : ''}` : 'none stored'}`,
    `Price exposure vs projection: ${m.priceExposure === null ? 'unknown' : formatPercent(m.priceExposure)}`,
    `Milestones: ${view.milestones.map((x) => `${x.title} (due ${formatDate(x.dueDate)}, ${x.status}${x.expectedValue ? `, expected ${x.expectedValue}` : ''})`).join('; ') || 'none'}`,
    `Other metrics observed in published reports: ${view.reports.filter((r) => r.status === 'published').flatMap((r) => r.observedMetrics.map((o) => `${o.label}: ${o.value}`)).join('; ') || 'none'}`,
    `Published reports: ${view.reports.filter((r) => r.status === 'published').length}; latest verified volume in a report: ${
      view.reports
        .filter((r) => r.status === 'published' && r.verifiedActualVolume !== null)
        .sort((a, b) => ((a.publishedAt ?? '') < (b.publishedAt ?? '') ? 1 : -1))[0]?.verifiedActualVolume ?? 'none'
    }`,
    `Recommendations already recorded for this alert: ${view.recommendations.filter((r) => r.alertId === alert.id).map((r) => r.text).join(' | ') || 'none'}`,
  ];
  return lines.join('\n');
}

const SYSTEM = `You draft short, factual text for Prudent Monitoring, a transaction-monitoring firm that verifies commodity-trade deals on behalf of investors in Nigeria.
Rules: use only the facts given; never invent numbers, dates, people or events; write in plain British English; no headings, bullet points, markdown or em dashes; no greetings or sign-offs; amounts stay as given in naira.
The reader is a finance professional. The analyst will edit what you write before it is saved.`;

const INSTRUCTIONS: Record<DraftKind, string> = {
  resolution:
    'Write a resolution note of two to four sentences for Prudent’s records explaining what would reasonably need to have happened for this alert to be closed, phrased as a note the analyst can confirm or amend (for example what was delivered, verified or repaid, and when). If the facts do not show the cause was addressed, say what evidence is still needed instead of claiming it was resolved.',
  recommendation:
    'Write a recommendation of two to four sentences addressed to the investor: what the alert means for their exposure in concrete terms, and the specific action Prudent recommends next (for example a site visit, a repayment schedule review, holding further disbursement, or waiting for verification). Be direct and proportionate to the severity.',
};

export interface AnthropicOptions {
  apiKey: string;
  model?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Calls the Messages API directly (Claude Opus 5.5 by default); a small, dependency-free client that works on Workers. */
export function anthropicDrafter({ apiKey, model = 'claude-opus-5-5', fetchImpl, timeoutMs = 20_000 }: AnthropicOptions): Drafter {
  // Call fetch through globalThis: a detached reference throws "Illegal invocation" on Workers.
  const doFetch: typeof fetch = fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  const attempt = async (kind: DraftKind, facts: string): Promise<string> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await doFetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model,
          // Opus 5.5 reasons before it answers; a small max_tokens can be spent on reasoning alone and leave no text block,
          // so give it room and ask for minimal effort (short factual notes do not need deep reasoning).
          max_tokens: 1024,
          output_config: { effort: 'low' },
          system: SYSTEM,
          messages: [{ role: 'user', content: `${INSTRUCTIONS[kind]}\n\nFacts:\n${facts}` }],
        }),
      });
      if (!res.ok) {
        const body = (await res.text().catch(() => '')).slice(0, 300);
        console.error(JSON.stringify({ event: 'ai.draft_failed', status: res.status, body }));
        throw new DrafterUnavailableError(res.status === 401 || res.status === 403 ? 'AI drafting is not configured correctly.' : 'AI drafting is not available right now.');
      }
      const json = (await res.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string };
      console.log(JSON.stringify({ event: 'ai.response', status: res.status, blocks: (json.content ?? []).map((c) => c.type), stop: json.stop_reason }));
      const text = (json.content ?? [])
        .filter((c) => c.type === 'text' && c.text)
        .map((c) => c.text!.trim())
        .join('\n')
        .trim();
      if (!text) {
        console.error(JSON.stringify({ event: 'ai.draft_failed', reason: 'empty_text', stop: json.stop_reason, blocks: (json.content ?? []).map((c) => c.type) }));
        throw new DrafterUnavailableError('The model returned no text. Try again.');
      }
      return text;
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    async draft({ kind, facts }) {
      // Network errors (connect timeouts, resets) get two retries with a short backoff; API answers do not.
      const attempts = 3;
      for (let i = 0; i < attempts; i += 1) {
        try {
          return await attempt(kind, facts);
        } catch (e) {
          if (e instanceof DrafterUnavailableError) throw e;
          const cause = e instanceof Error && 'cause' in e ? String((e as { cause?: unknown }).cause) : undefined;
          console.error(JSON.stringify({ event: 'ai.draft_failed', attempt: i + 1, error: String(e), cause }));
          if (i === attempts - 1) throw new DrafterUnavailableError('AI drafting could not reach the model. Check the network and try again.');
          await new Promise((r) => setTimeout(r, 500 * (i + 1)));
        }
      }
      throw new DrafterUnavailableError();
    },
  };
}

/** Deterministic drafter for tests and offline demos. */
export function fakeDrafter(reply: (request: DraftRequest) => string = (r) => `[${r.kind}] ${r.facts.split('\n')[1] ?? ''}`): Drafter {
  return { draft: async (request) => reply(request) };
}

/** Picks the adapter from the environment; null when no key is configured. */
export function drafterFromEnv(env: { ANTHROPIC_API_KEY?: string; ANTHROPIC_MODEL?: string }): Drafter | null {
  if (!env.ANTHROPIC_API_KEY) return null;
  return anthropicDrafter({ apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL || undefined });
}
