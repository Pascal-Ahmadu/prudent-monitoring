import { describe, expect, it } from 'vitest';
import { YahooFuturesProvider } from '@/lib/market/providers/yahoo-futures';
import { ProviderError } from '@/lib/market/provider';
import { centsPerBushelToUsdPerMt, SOYBEAN_BUSHEL_KG } from '@/lib/market/units';

/** Trimmed real response captured 2026-12-24 for ZS=F. */
const FIXTURE = {
  chart: {
    result: [
      {
        meta: {
          currency: 'USX',
          symbol: 'ZS=F',
          regularMarketPrice: 1286.25,
          regularMarketTime: 1798080465,
          shortName: 'Soybean Futures,Mar-2027',
        },
      },
    ],
    error: null,
  },
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const ctxWith = (handler: (url: string) => Response | Promise<Response>) => ({
  fetch: (async (input: RequestInfo | URL) => handler(String(input))) as typeof fetch,
  now: '2026-12-24T12:00:00Z',
});

describe('unit conversion', () => {
  it('converts US cents per 60 lb bushel to USD per metric tonne', () => {
    // 1286.25 ¢/bu = $12.8625/bu; 1 MT = 36.744 bushels → $472.62/MT
    expect(centsPerBushelToUsdPerMt(1286.25, SOYBEAN_BUSHEL_KG)).toBeCloseTo(472.62, 1);
  });

  it('rejects non-positive inputs', () => {
    expect(() => centsPerBushelToUsdPerMt(0, SOYBEAN_BUSHEL_KG)).toThrow();
    expect(() => centsPerBushelToUsdPerMt(100, 0)).toThrow();
  });
});

describe('YahooFuturesProvider', () => {
  const provider = new YahooFuturesProvider('https://example.test/chart');

  it('parses a quote into USD per MT with source and timestamp', async () => {
    let requested = '';
    const [quote] = await provider.fetchQuotes(
      ['soybeans'],
      ctxWith((url) => {
        requested = url;
        return jsonResponse(FIXTURE);
      }),
    );
    expect(requested).toContain('ZS%3DF');
    expect(quote.commodity).toBe('soybeans');
    expect(quote.currency).toBe('USD');
    expect(quote.unit).toBe('MT');
    expect(quote.pricePerUnit).toBeCloseTo(472.62, 1);
    expect(quote.fetchedAt).toBe(new Date(1798080465 * 1000).toISOString());
    expect(quote.isSimulated).toBe(false);
    expect(quote.source).toContain('ZS=F');
  });

  it('ignores commodities it does not support without calling the network', async () => {
    let calls = 0;
    const quotes = await provider.fetchQuotes(
      ['sesame', 'lithium'],
      ctxWith(() => {
        calls++;
        return jsonResponse(FIXTURE);
      }),
    );
    expect(quotes).toEqual([]);
    expect(calls).toBe(0);
  });

  it('throws a ProviderError on HTTP failure', async () => {
    await expect(provider.fetchQuotes(['soybeans'], ctxWith(() => jsonResponse({}, 429)))).rejects.toBeInstanceOf(ProviderError);
  });

  it('throws a ProviderError on a malformed body', async () => {
    await expect(provider.fetchQuotes(['soybeans'], ctxWith(() => jsonResponse({ chart: { result: [] } })))).rejects.toThrow(/Malformed/);
  });

  it('throws when Yahoo reports an error', async () => {
    const body = { chart: { result: null, error: { code: 'Not Found', description: 'No data found' } } };
    await expect(provider.fetchQuotes(['soybeans'], ctxWith(() => jsonResponse(body)))).rejects.toThrow(/No data found/);
  });

  it('refuses an unexpected quote currency rather than mis-converting', async () => {
    const body = structuredClone(FIXTURE);
    body.chart.result[0].meta.currency = 'USD';
    await expect(provider.fetchQuotes(['soybeans'], ctxWith(() => jsonResponse(body)))).rejects.toThrow(/currency/);
  });
});
