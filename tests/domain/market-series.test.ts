import { describe, expect, it } from 'vitest';
import { latestPrices, monthlyPriceSeries, monthsEndingAt, toHomeKobo } from '@/lib/domain/market-series';
import type { FxRate, PriceSnapshot } from '@/lib/domain/types';

const snap = (id: string, commodity: PriceSnapshot['commodity'], pricePerUnit: number, fetchedAt: string, currency = 'USD'): PriceSnapshot => ({
  id,
  commodity,
  pricePerUnit,
  currency,
  unit: 'MT',
  source: currency === 'USD' ? 'Live' : 'Simulated',
  fetchedAt,
  isSimulated: currency !== 'USD',
});

const fx = (rate: number, fetchedAt: string): FxRate => ({ id: `fx-${fetchedAt}`, base: 'USD', quote: 'NGN', rate, source: 'test', fetchedAt });

describe('monthsEndingAt', () => {
  it('lists the trailing months ending at the given date, crossing a year boundary', () => {
    expect(monthsEndingAt('2026-12-24T12:00:00Z', 6)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(monthsEndingAt('2027-02-01T00:00:00Z', 3)).toEqual(['2026-12', '2027-01', '2027-02']);
  });
});

describe('toHomeKobo', () => {
  it('converts with the latest FX rate at or before the snapshot', () => {
    const rates = [fx(1400, '2026-11-01T00:00:00Z'), fx(1500, '2026-12-01T00:00:00Z')];
    expect(toHomeKobo(snap('a', 'soybeans', 470, '2026-11-15T00:00:00Z'), rates)).toBe(470 * 1400 * 100);
    expect(toHomeKobo(snap('b', 'soybeans', 470, '2026-12-15T00:00:00Z'), rates)).toBe(470 * 1500 * 100);
  });

  it('falls back to the earliest rate for snapshots before any rate, and null without rates', () => {
    expect(toHomeKobo(snap('a', 'soybeans', 100, '2026-01-01T00:00:00Z'), [fx(1500, '2026-12-01T00:00:00Z')])).toBe(100 * 1500 * 100);
    expect(toHomeKobo(snap('a', 'soybeans', 100, '2026-01-01T00:00:00Z'), [])).toBeNull();
  });

  it('needs no rate for home-currency quotes', () => {
    expect(toHomeKobo(snap('a', 'sesame', 1_150_000, '2026-12-01T00:00:00Z', 'NGN'), [])).toBe(1_150_000 * 100);
  });
});

describe('monthlyPriceSeries', () => {
  const months = ['2026-10', '2026-11', '2026-12'];
  const rates = [fx(1500, '2026-10-01T00:00:00Z')];

  it('takes the last snapshot of each month and leaves gaps as null', () => {
    const series = monthlyPriceSeries(
      [snap('1', 'soybeans', 400, '2026-10-05T00:00:00Z'), snap('2', 'soybeans', 450, '2026-10-20T00:00:00Z'), snap('3', 'soybeans', 470, '2026-12-01T00:00:00Z')],
      rates,
      months,
    );
    expect(series.soybeans).toEqual([450 * 1500 * 100, null, 470 * 1500 * 100]);
    expect(series.sesame).toEqual([null, null, null]);
  });
});

describe('latestPrices', () => {
  it('reports latest, previous and fractional change per commodity', () => {
    const rates = [fx(1500, '2026-10-01T00:00:00Z')];
    const result = latestPrices([snap('1', 'soybeans', 400, '2026-12-01T00:00:00Z'), snap('2', 'soybeans', 440, '2026-12-10T00:00:00Z')], rates);
    const soy = result.find((r) => r.commodity === 'soybeans')!;
    expect(soy.latestKobo).toBe(440 * 1500 * 100);
    expect(soy.previousKobo).toBe(400 * 1500 * 100);
    expect(soy.change).toBeCloseTo(0.1, 10);
    expect(soy.fetchedAt).toBe('2026-12-10T00:00:00Z');
    const sesame = result.find((r) => r.commodity === 'sesame')!;
    expect(sesame).toMatchObject({ latestKobo: null, previousKobo: null, change: null, fetchedAt: null });
  });
});
