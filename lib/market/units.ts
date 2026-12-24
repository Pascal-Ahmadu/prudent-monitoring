/** Unit conversions for market quotes. Transactions are priced per metric tonne (MT). */

const KG_PER_LB = 0.45359237;
const KG_PER_MT = 1000;

/** CBOT soybean contracts are quoted in US cents per 60 lb bushel. */
export const SOYBEAN_BUSHEL_KG = 60 * KG_PER_LB; // 27.2155422 kg

export function centsPerBushelToUsdPerMt(centsPerBushel: number, bushelKg: number): number {
  if (!(centsPerBushel > 0) || !(bushelKg > 0)) throw new RangeError('Price and bushel weight must be positive');
  const usdPerBushel = centsPerBushel / 100;
  return usdPerBushel * (KG_PER_MT / bushelKg);
}

/** Rounds a per-unit price to 2 decimals for storage and display. */
export const round2 = (n: number) => Math.round(n * 100) / 100;
