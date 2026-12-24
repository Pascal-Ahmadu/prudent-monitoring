/**
 * Clearly-labelled simulated prices for commodities with no credible free
 * live feed (sesame, spodumene-grade lithium) and as a fallback for any live
 * source that fails. Deterministic per calendar day so dashboards are stable
 * and tests reproducible. Every quote carries isSimulated = true and a source
 * string that says so; the UI renders a "Simulated" badge.
 *
 * Reference levels are indicative USD/MT figures calibrated to the fictional
 * sample portfolio, not market data.
 */

import type { CommodityCode } from '@/lib/domain/types';
import type { PriceProvider, PriceQuote, ProviderContext } from '../provider';
import { round2 } from '../units';

export const SIMULATED_REFERENCE_USD_PER_MT: Record<CommodityCode, number> = {
  sesame: 780,
  soybeans: 470,
  lithium: 1100, // spodumene concentrate, not battery-grade carbonate
};

/** ±3% deterministic daily drift. */
const MAX_DRIFT = 0.03;

/** Small deterministic hash of a string into [0, 1). */
export function unitHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h / 4294967296;
}

export class SimulatedProvider implements PriceProvider {
  readonly name = 'Simulated (indicative, not market data)';
  readonly supports: readonly CommodityCode[] = ['sesame', 'soybeans', 'lithium'];

  constructor(private readonly reference = SIMULATED_REFERENCE_USD_PER_MT) {}

  async fetchQuotes(commodities: readonly CommodityCode[], ctx: ProviderContext): Promise<PriceQuote[]> {
    const day = ctx.now.slice(0, 10);
    return commodities
      .filter((c) => c in this.reference)
      .map((commodity) => {
        const drift = (unitHash(`${commodity}:${day}`) * 2 - 1) * MAX_DRIFT;
        return {
          commodity,
          pricePerUnit: round2(this.reference[commodity] * (1 + drift)),
          currency: 'USD',
          unit: 'MT',
          source: this.name,
          fetchedAt: ctx.now,
          isSimulated: true,
        };
      });
  }
}
