import { describe, expect, it } from 'vitest';
import { SIMULATED_REFERENCE_USD_PER_MT, SimulatedProvider, unitHash } from '@/lib/market/providers/simulated';

const ctx = (now: string) => ({ fetch: globalThis.fetch, now });

describe('SimulatedProvider', () => {
  const provider = new SimulatedProvider();

  it('labels every quote as simulated, in the source string and the flag', async () => {
    const quotes = await provider.fetchQuotes(['sesame', 'soybeans', 'lithium'], ctx('2026-12-24T12:00:00Z'));
    expect(quotes).toHaveLength(3);
    for (const q of quotes) {
      expect(q.isSimulated).toBe(true);
      expect(q.source.toLowerCase()).toContain('simulated');
      expect(q.currency).toBe('USD');
      expect(q.unit).toBe('MT');
      expect(q.fetchedAt).toBe('2026-12-24T12:00:00Z');
    }
  });

  it('is deterministic within a day and stays within ±3% of the reference', async () => {
    const [a] = await provider.fetchQuotes(['sesame'], ctx('2026-12-24T08:00:00Z'));
    const [b] = await provider.fetchQuotes(['sesame'], ctx('2026-12-24T20:00:00Z'));
    expect(a.pricePerUnit).toBe(b.pricePerUnit);
    const ref = SIMULATED_REFERENCE_USD_PER_MT.sesame;
    expect(Math.abs(a.pricePerUnit - ref) / ref).toBeLessThanOrEqual(0.03);
  });

  it('moves between days', async () => {
    const [a] = await provider.fetchQuotes(['lithium'], ctx('2026-12-24T12:00:00Z'));
    const [b] = await provider.fetchQuotes(['lithium'], ctx('2026-12-25T12:00:00Z'));
    expect(a.pricePerUnit).not.toBe(b.pricePerUnit);
  });

  it('only returns the commodities requested', async () => {
    const quotes = await provider.fetchQuotes(['lithium'], ctx('2026-12-24T12:00:00Z'));
    expect(quotes.map((q) => q.commodity)).toEqual(['lithium']);
  });
});

describe('unitHash', () => {
  it('maps strings into [0, 1) deterministically', () => {
    expect(unitHash('a')).toBe(unitHash('a'));
    expect(unitHash('a')).not.toBe(unitHash('b'));
    for (const s of ['x', 'sesame:2026-12-24', '']) {
      const h = unitHash(s);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });
});
