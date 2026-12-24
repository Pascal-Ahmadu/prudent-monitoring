import { describe, expect, it } from 'vitest';
import { formatNaira, formatNairaCompact, koboToNaira, nairaToKobo } from '@/lib/utils/money';

describe('nairaToKobo / koboToNaira', () => {
  it('converts whole naira', () => {
    expect(nairaToKobo(100_000_000)).toBe(10_000_000_000);
    expect(koboToNaira(10_000_000_000)).toBe(100_000_000);
  });

  it('rounds fractional naira to the nearest kobo', () => {
    expect(nairaToKobo(1.005)).toBe(101);
    expect(nairaToKobo(0.1 + 0.2)).toBe(30);
  });

  it('rejects non-finite or negative amounts', () => {
    expect(() => nairaToKobo(-1)).toThrow();
    expect(() => nairaToKobo(Number.NaN)).toThrow();
  });
});

describe('formatNaira', () => {
  it('formats whole-naira amounts with grouping and no decimals', () => {
    expect(formatNaira(13_000_000_000)).toBe('₦130,000,000');
  });

  it('shows kobo when present', () => {
    expect(formatNaira(123_456)).toBe('₦1,234.56');
  });

  it('formats zero', () => {
    expect(formatNaira(0)).toBe('₦0');
  });
});

describe('formatNairaCompact', () => {
  it('abbreviates millions for dashboard tiles', () => {
    expect(formatNairaCompact(13_000_000_000)).toBe('₦130m');
    expect(formatNairaCompact(5_000_000_000)).toBe('₦50m');
  });

  it('keeps one decimal when needed', () => {
    expect(formatNairaCompact(12_550_000_000)).toBe('₦125.5m');
    expect(formatNairaCompact(115_000_000)).toBe('₦1.15m');
    expect(formatNairaCompact(109_852_800)).toBe('₦1.1m');
  });

  it('uses thousands and billions where appropriate', () => {
    expect(formatNairaCompact(250_000_00)).toBe('₦250k');
    expect(formatNairaCompact(1_500_000_000_00)).toBe('₦1.5bn');
  });

  it('falls back to full formatting under a thousand', () => {
    expect(formatNairaCompact(95_000)).toBe('₦950');
  });
});
