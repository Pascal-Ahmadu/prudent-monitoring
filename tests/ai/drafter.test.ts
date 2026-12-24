import { describe, expect, it } from 'vitest';
import type { TransactionView } from '@/lib/app/contract';
import type { Alert } from '@/lib/domain/types';
import { alertFacts, anthropicDrafter, DrafterUnavailableError, drafterFromEnv, fakeDrafter } from '@/lib/ai/drafter';

const alert: Alert = {
  id: 'alt-1',
  transactionId: 'txn-1',
  rule: 'procurement_shortfall',
  severity: 'high',
  status: 'open',
  message: 'Verified procurement of 80 MT is 20% below the expected 100 MT (threshold 10%).',
  data: {},
  createdAt: '2026-11-03T09:00:00Z',
  resolvedAt: null,
  resolutionNote: null,
};

const view = {
  transaction: {
    id: 'txn-1',
    investeeId: 'ivt-1',
    investorId: 'inv-1',
    commodity: 'sesame',
    sector: 'Agriculture',
    startDate: '2026-10-01',
    endDate: '2027-03-31',
    capitalDeployedKobo: 10_000_000_000,
    expectedVolume: 100,
    volumeUnit: 'MT',
    procurementPricePerUnitKobo: 90_000_000,
    projectedSellingPricePerUnitKobo: 110_000_000,
    deviationThreshold: 0.1,
  },
  investee: { id: 'ivt-1', name: 'Alpha Commodities', sector: 'Agriculture' },
  investor: { id: 'inv-1', name: 'Investor A' },
  metrics: { totalRepaidKobo: 2_000_000_000, outstandingPrincipalKobo: 8_000_000_000, verifiedActualVolume: 80, procurementDeviation: 0.2, estimatedGrossMargin: 0.2, priceExposure: -0.045, marketValueOfStockKobo: 8_800_000_000 },
  milestones: [{ id: 'm1', transactionId: 'txn-1', title: 'Procurement complete', dueDate: '2026-12-15', status: 'pending', completedAt: null }],
  reports: [],
  evidence: [],
  repayments: [],
  alerts: [alert],
  recommendations: [],
  marketPrice: { pricePerUnitKobo: 105_000_000, quotedPrice: 750, quotedCurrency: 'USD', unit: 'MT', source: 'Simulated', fetchedAt: '2026-12-24T05:00:00Z', isSimulated: true, isStale: false },
} as unknown as TransactionView;

describe('alertFacts', () => {
  it('lists only structured facts the model may use, in naira with the simulated flag', () => {
    const facts = alertFacts(alert, view, '2026-12-24T12:00:00Z');
    expect(facts).toContain('Alert rule: Procurement shortfall (high severity');
    expect(facts).toContain('Investee: Alpha Commodities (Agriculture)');
    expect(facts).toContain('verified volume: 80 MT');
    expect(facts).toContain('procurement deviation: 20%');
    expect(facts).toContain('(simulated, not market data)');
    expect(facts).toContain('Procurement complete (due 15 Dec 2026, pending)');
    expect(facts).not.toContain('kobo');
  });
});

describe('anthropicDrafter', () => {
  const okResponse = (text: string) => new Response(JSON.stringify({ content: [{ type: 'text', text }] }), { status: 200, headers: { 'content-type': 'application/json' } });

  it('posts the facts with the kind-specific instruction and returns the text', async () => {
    let captured: { url: string; init: RequestInit } | null = null;
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      captured = { url: String(input), init: init! };
      return okResponse('  Draft note.  ');
    }) as typeof fetch;
    const drafter = anthropicDrafter({ apiKey: 'test-key', fetchImpl });
    const text = await drafter.draft({ kind: 'recommendation', facts: 'Alert rule: X' });
    expect(text).toBe('Draft note.');
    expect(captured!.url).toBe('https://api.anthropic.com/v1/messages');
    const headers = captured!.init.headers as Record<string, string>;
    expect(headers['x-api-key']).toBe('test-key');
    const body = JSON.parse(String(captured!.init.body));
    expect(body.model).toBe('claude-opus-5-5');
    expect(body.messages[0].content).toContain('addressed to the investor');
    expect(body.messages[0].content).toContain('Alert rule: X');
    expect(body.system).toContain('never invent numbers');
  });

  it('maps API failures to DrafterUnavailableError without leaking details', async () => {
    const fetchImpl = (async () => new Response('nope', { status: 500 })) as typeof fetch;
    const drafter = anthropicDrafter({ apiKey: 'k', fetchImpl });
    await expect(drafter.draft({ kind: 'resolution', facts: '' })).rejects.toBeInstanceOf(DrafterUnavailableError);
  });

  it('treats a bad key as a configuration problem', async () => {
    const fetchImpl = (async () => new Response('', { status: 401 })) as typeof fetch;
    const drafter = anthropicDrafter({ apiKey: 'k', fetchImpl });
    await expect(drafter.draft({ kind: 'resolution', facts: '' })).rejects.toThrow(/not configured/);
  });

  it('retries network errors, then reports the model as unreachable', async () => {
    let calls = 0;
    const flaky = (async () => {
      calls += 1;
      if (calls === 1) throw new Error('fetch failed');
      return okResponse('Second try.');
    }) as typeof fetch;
    await expect(anthropicDrafter({ apiKey: 'k', fetchImpl: flaky }).draft({ kind: 'resolution', facts: '' })).resolves.toBe('Second try.');
    expect(calls).toBe(2);

    const boom = (async () => {
      throw new Error('ECONNRESET');
    }) as typeof fetch;
    await expect(anthropicDrafter({ apiKey: 'k', fetchImpl: boom }).draft({ kind: 'resolution', facts: '' })).rejects.toThrow(/could not reach/);
    const empty = (async () => okResponse('')) as typeof fetch;
    await expect(anthropicDrafter({ apiKey: 'k', fetchImpl: empty }).draft({ kind: 'resolution', facts: '' })).rejects.toBeInstanceOf(DrafterUnavailableError);
  });
});

describe('drafterFromEnv', () => {
  it('is null without a key so the UI can hide the feature', () => {
    expect(drafterFromEnv({})).toBeNull();
    expect(drafterFromEnv({ ANTHROPIC_API_KEY: 'k' })).not.toBeNull();
  });
});

describe('fakeDrafter', () => {
  it('returns a deterministic draft for tests', async () => {
    const text = await fakeDrafter().draft({ kind: 'resolution', facts: 'Today: x\nAlert rule: Y' });
    expect(text).toBe('[resolution] Alert rule: Y');
  });
});
