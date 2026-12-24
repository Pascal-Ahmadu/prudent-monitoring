/**
 * Live soybean prices from CBOT front-month futures (ZS=F) via Yahoo Finance's
 * public chart endpoint. No API key. Quotes arrive in US cents per bushel and
 * are converted to USD per metric tonne.
 *
 * Caveat recorded in the technical doc: this is an unofficial endpoint and may
 * rate-limit or change; the simulated provider covers any gap and the UI shows
 * the source and timestamp of whatever was stored.
 */

import type { CommodityCode } from '@/lib/domain/types';
import { type PriceProvider, type PriceQuote, type ProviderContext, ProviderError } from '../provider';
import { centsPerBushelToUsdPerMt, round2, SOYBEAN_BUSHEL_KG } from '../units';

const SYMBOLS: Partial<Record<CommodityCode, string>> = {
  soybeans: 'ZS=F',
};

interface YahooChartResponse {
  chart?: {
    result?: {
      meta?: { symbol?: string; currency?: string; regularMarketPrice?: number; regularMarketTime?: number; shortName?: string };
    }[];
    error?: { code?: string; description?: string } | null;
  };
}

export class YahooFuturesProvider implements PriceProvider {
  readonly name = 'Yahoo Finance (CBOT futures)';
  readonly supports: readonly CommodityCode[] = ['soybeans'];

  constructor(private readonly baseUrl = 'https://query1.finance.yahoo.com/v8/finance/chart') {}

  async fetchQuotes(commodities: readonly CommodityCode[], ctx: ProviderContext): Promise<PriceQuote[]> {
    const quotes: PriceQuote[] = [];
    for (const commodity of commodities) {
      const symbol = SYMBOLS[commodity];
      if (!symbol) continue;
      quotes.push(await this.fetchOne(commodity, symbol, ctx));
    }
    return quotes;
  }

  private async fetchOne(commodity: CommodityCode, symbol: string, ctx: ProviderContext): Promise<PriceQuote> {
    const url = `${this.baseUrl}/${encodeURIComponent(symbol)}?range=1d&interval=1d`;
    const res = await ctx.fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (PrudentMonitoring)' } });
    if (!res.ok) throw new ProviderError(this.name, `HTTP ${res.status} for ${symbol}`);

    const body = (await res.json()) as YahooChartResponse;
    if (body.chart?.error) throw new ProviderError(this.name, body.chart.error.description ?? body.chart.error.code ?? 'error');
    const meta = body.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number' || typeof meta.regularMarketTime !== 'number') {
      throw new ProviderError(this.name, `Malformed response for ${symbol}`);
    }
    if (meta.currency !== 'USX') throw new ProviderError(this.name, `Unexpected currency ${meta.currency} for ${symbol}`);

    return {
      commodity,
      pricePerUnit: round2(centsPerBushelToUsdPerMt(meta.regularMarketPrice, SOYBEAN_BUSHEL_KG)),
      currency: 'USD',
      unit: 'MT',
      source: `${this.name} ${symbol}${meta.shortName ? ` — ${meta.shortName}` : ''}`,
      fetchedAt: new Date(meta.regularMarketTime * 1000).toISOString(),
      isSimulated: false,
    };
  }
}
