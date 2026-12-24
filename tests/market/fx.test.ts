import { describe, expect, it } from 'vitest';
import { OpenErApiFxProvider } from '@/lib/market/providers/open-er-api';
import { ProviderError } from '@/lib/market/provider';

const FIXTURE = {
  result: 'success',
  time_last_update_unix: 1798070551,
  base_code: 'USD',
  rates: { USD: 1, NGN: 1532.4, EUR: 0.92 },
};

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ctxWith = (handler: (url: string) => Response) => ({
  fetch: (async (input: RequestInfo | URL) => handler(String(input))) as typeof fetch,
  now: '2026-12-24T12:00:00Z',
});

describe('OpenErApiFxProvider', () => {
  const provider = new OpenErApiFxProvider('https://example.test/latest');

  it('returns the USD→NGN rate with the source timestamp', async () => {
    const rate = await provider.fetchRate('USD', 'NGN', ctxWith(() => jsonResponse(FIXTURE)));
    expect(rate).toEqual({
      base: 'USD',
      quote: 'NGN',
      rate: 1532.4,
      source: provider.name,
      fetchedAt: '2026-12-24T00:02:31.000Z',
    });
  });

  it('returns null when the quote currency is missing', async () => {
    expect(await provider.fetchRate('USD', 'XXX', ctxWith(() => jsonResponse(FIXTURE)))).toBeNull();
  });

  it('throws ProviderError on HTTP failure or an error result', async () => {
    await expect(provider.fetchRate('USD', 'NGN', ctxWith(() => jsonResponse({}, 503)))).rejects.toBeInstanceOf(ProviderError);
    await expect(
      provider.fetchRate('USD', 'NGN', ctxWith(() => jsonResponse({ result: 'error', 'error-type': 'unsupported-code' }))),
    ).rejects.toThrow(/unsupported-code/);
  });
});
