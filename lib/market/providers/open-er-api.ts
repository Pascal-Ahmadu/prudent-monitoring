/**
 * USD→NGN (and other pairs) from the free, key-less open.er-api.com endpoint
 * (ExchangeRate-API open tier, updated daily).
 */

import { type FxProvider, type FxQuote, type ProviderContext, ProviderError } from '../provider';

interface OpenErApiResponse {
  result?: string;
  'error-type'?: string;
  time_last_update_unix?: number;
  rates?: Record<string, number>;
}

export class OpenErApiFxProvider implements FxProvider {
  readonly name = 'open.er-api.com (ExchangeRate-API, daily)';

  constructor(private readonly baseUrl = 'https://open.er-api.com/v6/latest') {}

  async fetchRate(base: string, quote: string, ctx: ProviderContext): Promise<FxQuote | null> {
    const res = await ctx.fetch(`${this.baseUrl}/${encodeURIComponent(base)}`, {
      headers: { 'user-agent': 'Mozilla/5.0 (PrudentMonitoring)' },
    });
    if (!res.ok) throw new ProviderError(this.name, `HTTP ${res.status} for ${base}`);

    const body = (await res.json()) as OpenErApiResponse;
    if (body.result !== 'success' || !body.rates) {
      throw new ProviderError(this.name, body['error-type'] ?? 'Malformed response');
    }
    const rate = body.rates[quote];
    if (typeof rate !== 'number' || !(rate > 0)) return null;

    return {
      base,
      quote,
      rate,
      source: this.name,
      fetchedAt: body.time_last_update_unix ? new Date(body.time_last_update_unix * 1000).toISOString() : ctx.now,
    };
  }
}
