/**
 * Refresh orchestration: ask each provider in priority order, keep the first
 * quote per commodity (live sources are listed before the simulated one),
 * persist snapshots and the FX rate, and report failures instead of throwing
 * so one broken source never blocks the others.
 */

import type { Clock, IdGenerator, Store } from '@/lib/app/ports';
import type { CommodityCode, FxRate, PriceSnapshot } from '@/lib/domain/types';
import type { Fetcher, FxProvider, PriceProvider, PriceQuote } from './provider';

export interface RefreshDeps {
  store: Store;
  clock: Clock;
  ids: IdGenerator;
  /** Priority order. Put live providers first and the simulated one last. */
  providers: readonly PriceProvider[];
  fx: FxProvider | null;
  fetch?: Fetcher;
  /** Defaults to every commodity present on a transaction. */
  commodities?: readonly CommodityCode[];
  /** Currency pairs to refresh. Default USD→NGN. */
  fxPairs?: readonly [string, string][];
}

export interface RefreshFailure {
  provider: string;
  error: string;
}

export interface RefreshReport {
  snapshots: PriceSnapshot[];
  fxRates: FxRate[];
  failures: RefreshFailure[];
  /** Commodities for which no provider returned a quote. */
  uncovered: CommodityCode[];
}

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function refreshMarketData(deps: RefreshDeps): Promise<RefreshReport> {
  const { store, clock, ids, providers, fx } = deps;
  // Call through globalThis: on Workers a detached `fetch` invoked as `ctx.fetch(...)` throws "Illegal invocation".
  const ctx = { fetch: deps.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init)), now: clock.now() };
  const report: RefreshReport = { snapshots: [], fxRates: [], failures: [], uncovered: [] };

  const commodities = deps.commodities ?? [...new Set((await store.transactions.all()).map((t) => t.commodity))];
  const chosen = new Map<CommodityCode, PriceQuote>();

  for (const provider of providers) {
    const wanted = commodities.filter((c) => provider.supports.includes(c) && !chosen.has(c));
    if (wanted.length === 0) continue;
    try {
      for (const quote of await provider.fetchQuotes(wanted, ctx)) {
        if (wanted.includes(quote.commodity) && !chosen.has(quote.commodity)) chosen.set(quote.commodity, quote);
      }
    } catch (e) {
      report.failures.push({ provider: provider.name, error: errorMessage(e) });
    }
  }

  for (const commodity of commodities) {
    const quote = chosen.get(commodity);
    if (!quote) {
      report.uncovered.push(commodity);
      continue;
    }
    report.snapshots.push(await store.priceSnapshots.insert({ id: ids.next('price'), ...quote }));
  }

  if (fx) {
    for (const [base, quote] of deps.fxPairs ?? [['USD', 'NGN']]) {
      try {
        const rate = await fx.fetchRate(base, quote, ctx);
        if (rate) report.fxRates.push(await store.fxRates.insert({ id: ids.next('fx'), ...rate }));
        else report.failures.push({ provider: fx.name, error: `No rate for ${base}/${quote}` });
      } catch (e) {
        report.failures.push({ provider: fx.name, error: errorMessage(e) });
      }
    }
  }

  return report;
}
