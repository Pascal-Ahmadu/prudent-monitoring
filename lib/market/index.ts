import { OpenErApiFxProvider } from './providers/open-er-api';
import { SimulatedProvider } from './providers/simulated';
import { YahooFuturesProvider } from './providers/yahoo-futures';
import type { FxProvider, PriceProvider } from './provider';

/** Live sources first, simulated last so it only fills gaps. */
export function defaultPriceProviders(): PriceProvider[] {
  return [new YahooFuturesProvider(), new SimulatedProvider()];
}

export function defaultFxProvider(): FxProvider {
  return new OpenErApiFxProvider();
}

export type { FxProvider, PriceProvider, PriceQuote, FxQuote, Fetcher } from './provider';
export { refreshMarketData, type RefreshReport } from './refresh';
