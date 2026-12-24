/**
 * Market-data ports. A PriceProvider turns an external source into quotes in
 * a common shape; the refresh orchestrator persists them as PriceSnapshots.
 * Adding a source means adding one adapter; nothing else changes.
 */

import type { CommodityCode, FxRate, PriceSnapshot } from '@/lib/domain/types';

export type Fetcher = typeof fetch;

export interface ProviderContext {
  fetch: Fetcher;
  /** ISO 8601, injected for determinism. */
  now: string;
}

/** A quote before it is given an id and stored. */
export type PriceQuote = Omit<PriceSnapshot, 'id'>;

export type FxQuote = Omit<FxRate, 'id'>;

export interface PriceProvider {
  readonly name: string;
  readonly supports: readonly CommodityCode[];
  /** Returns quotes for the requested commodities it supports. Throws on transport or parse failure. */
  fetchQuotes(commodities: readonly CommodityCode[], ctx: ProviderContext): Promise<PriceQuote[]>;
}

export interface FxProvider {
  readonly name: string;
  fetchRate(base: string, quote: string, ctx: ProviderContext): Promise<FxQuote | null>;
}

export class ProviderError extends Error {
  constructor(
    public readonly provider: string,
    message: string,
  ) {
    super(`${provider}: ${message}`);
    this.name = 'ProviderError';
  }
}
