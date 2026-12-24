/**
 * Scheduled job: refresh market data into D1, then run every risk rule.
 * Called from the Worker's `scheduled` handler (see worker.ts) and reusable
 * from a protected route for manual triggering.
 */

import { createMonitoringApp } from '@/lib/app/monitoring-app';
import { randomIds, systemClock } from '@/lib/app/runtime';
import type { Clock, IdGenerator, Store } from '@/lib/app/ports';
import { createD1Store } from '@/lib/db/d1';
import { defaultFxProvider, defaultPriceProviders } from './index';
import type { Fetcher, FxProvider, PriceProvider } from './provider';
import { refreshMarketData, type RefreshReport } from './refresh';

export interface ScheduledRunDeps {
  store: Store;
  clock?: Clock;
  ids?: IdGenerator;
  providers?: readonly PriceProvider[];
  fx?: FxProvider | null;
  fetch?: Fetcher;
}

export interface ScheduledRunSummary extends RefreshReport {
  alertsRaised: number;
  ranAt: string;
}

export async function runScheduledRefresh(deps: ScheduledRunDeps): Promise<ScheduledRunSummary> {
  const clock = deps.clock ?? systemClock;
  const ids = deps.ids ?? randomIds;
  const report = await refreshMarketData({
    store: deps.store,
    clock,
    ids,
    providers: deps.providers ?? defaultPriceProviders(),
    fx: deps.fx === undefined ? defaultFxProvider() : deps.fx,
    fetch: deps.fetch,
  });
  const app = createMonitoringApp({ store: deps.store, clock, ids });
  const alerts = await app.evaluateRisks();
  return { ...report, alertsRaised: alerts.length, ranAt: clock.now() };
}

/** Entry point for the Cloudflare cron trigger. */
export async function runScheduledRefreshOnD1(env: { DB: D1Database }): Promise<ScheduledRunSummary> {
  return runScheduledRefresh({ store: createD1Store(env.DB) });
}
