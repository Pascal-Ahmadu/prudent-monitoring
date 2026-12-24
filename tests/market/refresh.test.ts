import { describe, expect, it } from 'vitest';
import { runScheduledRefresh } from '@/lib/market/cron';
import type { FxProvider, PriceProvider, PriceQuote, ProviderContext } from '@/lib/market/provider';
import { SimulatedProvider } from '@/lib/market/providers/simulated';
import { refreshMarketData } from '@/lib/market/refresh';
import { INVESTEES } from '@/lib/seed/sample-data';
import { World } from '../support/world';

const NOW = '2026-12-24T12:00:00Z';

const liveQuote = (commodity: PriceQuote['commodity'], pricePerUnit: number): PriceQuote => ({
  commodity,
  pricePerUnit,
  currency: 'USD',
  unit: 'MT',
  source: 'Live Test Feed',
  fetchedAt: NOW,
  isSimulated: false,
});

const stubProvider = (name: string, supports: PriceQuote['commodity'][], impl: (c: readonly PriceQuote['commodity'][]) => Promise<PriceQuote[]>): PriceProvider => ({
  name,
  supports,
  fetchQuotes: (c) => impl(c),
});

const stubFx = (rate: number | null, fail = false): FxProvider => ({
  name: 'Stub FX',
  async fetchRate(base, quote, ctx: ProviderContext) {
    if (fail) throw new Error('fx down');
    return rate === null ? null : { base, quote, rate, source: 'Stub FX', fetchedAt: ctx.now };
  },
});

async function seededWorld() {
  const world = new World();
  await world.seedSampleData();
  world.clock.set(NOW);
  return world;
}

describe('refreshMarketData', () => {
  it('calls the global fetch as a free function, as Workers require (a detached fetch throws Illegal invocation)', async () => {
    const world = await seededWorld();
    const calls: unknown[] = [];
    const strictFetch = function (this: unknown, input: RequestInfo | URL) {
      if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
      calls.push(String(input));
      return Promise.resolve(new Response('{}', { status: 200 }));
    } as unknown as typeof fetch;
    const original = globalThis.fetch;
    globalThis.fetch = strictFetch;
    try {
      const viaCtx: PriceProvider = {
        name: 'Ctx caller',
        supports: ['soybeans'],
        async fetchQuotes(_c, ctx) {
          await ctx.fetch('https://example.test/quote');
          return [liveQuote('soybeans', 480)];
        },
      };
      const report = await refreshMarketData({ store: world.store, clock: world.clock, ids: world.ids, providers: [viaCtx, new SimulatedProvider()], fx: stubFx(1500) });
      expect(report.failures).toEqual([]);
      expect(calls).toEqual(['https://example.test/quote']);
    } finally {
      globalThis.fetch = original;
    }
  });

  it('prefers the live provider and lets the simulated one fill only the gaps', async () => {
    const world = await seededWorld();
    const live = stubProvider('Live', ['soybeans'], async () => [liveQuote('soybeans', 480)]);
    const report = await refreshMarketData({
      store: world.store,
      clock: world.clock,
      ids: world.ids,
      providers: [live, new SimulatedProvider()],
      fx: stubFx(1500),
    });

    expect(report.failures).toEqual([]);
    expect(report.uncovered).toEqual([]);
    const byCommodity = Object.fromEntries(report.snapshots.map((s) => [s.commodity, s]));
    expect(byCommodity.soybeans.isSimulated).toBe(false);
    expect(byCommodity.soybeans.pricePerUnit).toBe(480);
    expect(byCommodity.sesame.isSimulated).toBe(true);
    expect(byCommodity.lithium.isSimulated).toBe(true);
    expect(report.fxRates).toHaveLength(1);
    expect(await world.store.priceSnapshots.all()).toHaveLength(3);
  });

  it('isolates a failing provider: others still run and the failure is reported', async () => {
    const world = await seededWorld();
    const broken = stubProvider('Broken', ['soybeans', 'sesame'], async () => {
      throw new Error('HTTP 429');
    });
    const report = await refreshMarketData({
      store: world.store,
      clock: world.clock,
      ids: world.ids,
      providers: [broken, new SimulatedProvider()],
      fx: stubFx(1500),
    });
    expect(report.failures).toEqual([{ provider: 'Broken', error: 'HTTP 429' }]);
    expect(report.snapshots.map((s) => s.isSimulated)).toEqual([true, true, true]);
  });

  it('reports commodities no provider could price and a missing FX rate', async () => {
    const world = await seededWorld();
    const report = await refreshMarketData({
      store: world.store,
      clock: world.clock,
      ids: world.ids,
      providers: [stubProvider('Live', ['soybeans'], async () => [liveQuote('soybeans', 480)])],
      fx: stubFx(null),
    });
    expect(report.uncovered.sort()).toEqual(['lithium', 'sesame']);
    expect(report.fxRates).toEqual([]);
    expect(report.failures[0].error).toMatch(/No rate/);
  });

  it('survives an FX outage', async () => {
    const world = await seededWorld();
    const report = await refreshMarketData({
      store: world.store,
      clock: world.clock,
      ids: world.ids,
      providers: [new SimulatedProvider()],
      fx: stubFx(null, true),
    });
    expect(report.snapshots).toHaveLength(3);
    expect(report.failures).toEqual([{ provider: 'Stub FX', error: 'fx down' }]);
  });

  it('only prices commodities that appear on transactions', async () => {
    const world = new World();
    await world.addParties();
    world.clock.set(NOW);
    const report = await refreshMarketData({
      store: world.store,
      clock: world.clock,
      ids: world.ids,
      providers: [new SimulatedProvider()],
      fx: null,
    });
    expect(report.snapshots).toEqual([]);
  });
});

describe('runScheduledRefresh', () => {
  it('stores prices converted through FX so the transaction view shows NGN, then raises market alerts', async () => {
    const world = await seededWorld();
    // Sesame live at USD 500/MT with USD→NGN 1500 = ₦750,000/MT, 35% below Alpha's projected ₦1,150,000.
    const live = stubProvider('Live', ['sesame', 'soybeans', 'lithium'], async (cs) => cs.map((c) => liveQuote(c, 500)));
    const summary = await runScheduledRefresh({
      store: world.store,
      clock: world.clock,
      ids: world.ids,
      providers: [live],
      fx: stubFx(1500),
    });

    expect(summary.failures).toEqual([]);
    expect(summary.ranAt).toBe(NOW);
    const view = await world.view('Prudent', INVESTEES.alpha.name);
    expect(view.marketPrice).toMatchObject({
      pricePerUnitKobo: 750_000 * 100,
      quotedPrice: 500,
      quotedCurrency: 'USD',
      unit: 'MT',
      isSimulated: false,
      isStale: false,
    });
    expect(view.metrics.priceExposure).toBeCloseTo((750_000 - 1_150_000) / 1_150_000, 6);
    expect(view.alerts.some((a) => a.rule === 'adverse_price_move')).toBe(true);
    expect(summary.alertsRaised).toBeGreaterThanOrEqual(1);
  });

  it('leaves the market price unavailable when quotes are in USD but no FX rate exists', async () => {
    const world = await seededWorld();
    await runScheduledRefresh({
      store: world.store,
      clock: world.clock,
      ids: world.ids,
      providers: [new SimulatedProvider()],
      fx: null,
    });
    const view = await world.view('Prudent', INVESTEES.alpha.name);
    expect(view.marketPrice).toBeNull();
    expect(view.alerts.some((a) => a.rule === 'stale_market_data')).toBe(true);
  });
});
