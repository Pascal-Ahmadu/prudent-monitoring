/**
 * Custom Worker entry point. Wraps the OpenNext-generated worker so the same
 * deployment also handles Cloudflare Cron Triggers: every run refreshes
 * commodity prices into D1 and re-evaluates every risk rule.
 *
 * `@open-next/worker.js` resolves to `.open-next/worker.js` after
 * `opennextjs-cloudflare build` and to types/open-next/worker.d.ts otherwise
 * (ordered tsconfig path alias), so this file type-checks on a fresh checkout.
 * All logic lives in lib/market/cron.ts, which is fully tested.
 */

import handler from '@open-next/worker.js';
import { runScheduledRefreshOnD1 } from './lib/market/cron';

export default {
  fetch: handler.fetch,

  async scheduled(controller: ScheduledController, env: CloudflareEnv, ctx: ExecutionContext) {
    ctx.waitUntil(
      runScheduledRefreshOnD1(env)
        .then((summary) => {
          console.log(
            JSON.stringify({
              event: 'market.refresh',
              cron: controller.cron,
              ranAt: summary.ranAt,
              snapshots: summary.snapshots.map((s) => `${s.commodity}:${s.pricePerUnit}${s.currency}/${s.unit}${s.isSimulated ? ' (simulated)' : ''}`),
              fxRates: summary.fxRates.map((r) => `${r.base}/${r.quote}=${r.rate}`),
              uncovered: summary.uncovered,
              failures: summary.failures,
              alertsRaised: summary.alertsRaised,
            }),
          );
        })
        .catch((err) => {
          console.error(JSON.stringify({ event: 'market.refresh.failed', cron: controller.cron, error: String(err) }));
        }),
    );
  },
} satisfies ExportedHandler<CloudflareEnv>;

// Durable Objects and queue consumers OpenNext may bind must be re-exported from the entry module.
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from '@open-next/worker.js';
