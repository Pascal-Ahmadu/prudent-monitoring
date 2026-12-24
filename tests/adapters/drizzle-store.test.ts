/**
 * Conformance test for the Drizzle Store adapter on the production schema,
 * backed by a real SQLite database (node:sqlite). Proves the adapter honours
 * the Table port semantics the in-memory store defines, then runs the seeded
 * portfolio through the full application layer on top of it.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { Store } from '@/lib/app/ports';
import { INVESTEES } from '@/lib/seed/sample-data';
import { createSqliteTestDb } from '../support/sqlite-db';
import { World, naira } from '../support/world';

let store: Store;

beforeEach(() => {
  store = createSqliteTestDb().store;
});

describe('Table port semantics on SQLite', () => {
  it('get returns null for a missing id', async () => {
    expect(await store.investors.get('nope')).toBeNull();
  });

  it('insert then get round-trips a row', async () => {
    await store.investors.insert({ id: 'inv-1', name: 'Investor One' });
    expect(await store.investors.get('inv-1')).toEqual({ id: 'inv-1', name: 'Investor One' });
  });

  it('rejects duplicate ids', async () => {
    await store.investors.insert({ id: 'inv-1', name: 'A' });
    await expect(store.investors.insert({ id: 'inv-1', name: 'B' })).rejects.toThrow();
  });

  it('all() preserves insertion order', async () => {
    for (const id of ['c', 'a', 'b']) await store.investors.insert({ id, name: id });
    expect((await store.investors.all()).map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });

  it('where() filters on equality and on null', async () => {
    await store.users.insert({ id: 'u1', email: 'a@x', name: 'A', role: 'prudent', partyId: null });
    await store.users.insert({ id: 'u2', email: 'b@x', name: 'B', role: 'investor', partyId: 'inv-1' });
    await store.users.insert({ id: 'u3', email: 'c@x', name: 'C', role: 'investor', partyId: 'inv-2' });
    expect((await store.users.where({ role: 'investor' })).map((u) => u.id)).toEqual(['u2', 'u3']);
    expect((await store.users.where({ partyId: null })).map((u) => u.id)).toEqual(['u1']);
    expect((await store.users.where({ role: 'investor', partyId: 'inv-2' })).map((u) => u.id)).toEqual(['u3']);
    expect(await store.users.where({ email: 'zzz' })).toEqual([]);
  });

  it('update merges a patch and returns the stored row', async () => {
    await store.investees.insert({ id: 'ivt-1', name: 'Old', sector: 'Agri' });
    const updated = await store.investees.update('ivt-1', { name: 'New' });
    expect(updated).toEqual({ id: 'ivt-1', name: 'New', sector: 'Agri' });
    expect(await store.investees.get('ivt-1')).toEqual(updated);
  });

  it('update of a missing row throws', async () => {
    await expect(store.investees.update('missing', { name: 'x' })).rejects.toThrow();
  });

  it('round-trips JSON, boolean, real and nullable columns', async () => {
    await store.alerts.insert({
      id: 'al-1',
      transactionId: 'txn-1',
      rule: 'procurement_shortfall',
      severity: 'high',
      status: 'open',
      message: 'm',
      data: { deviation: 0.2, verifiedActualVolume: 80, note: null },
      createdAt: '2026-12-23T00:00:00Z',
      resolvedAt: null,
      resolutionNote: null,
    });
    expect((await store.alerts.get('al-1'))?.data).toEqual({ deviation: 0.2, verifiedActualVolume: 80, note: null });

    await store.priceSnapshots.insert({
      id: 'p1',
      commodity: 'sesame',
      pricePerUnit: 1234.5,
      currency: 'USD',
      unit: 'MT',
      source: 'Simulated',
      fetchedAt: '2026-12-23T00:00:00Z',
      isSimulated: true,
    });
    const snap = await store.priceSnapshots.get('p1');
    expect(snap?.isSimulated).toBe(true);
    expect(snap?.pricePerUnit).toBe(1234.5);
  });
});

describe('application layer on the SQLite adapter', () => {
  it('seeds the sample portfolio and reproduces the brief’s numbers', async () => {
    const world = new World(store);
    await world.seedSampleData();

    expect(await world.exposureOf('Investor A')).toBe(naira(130_000_000));
    expect(await world.exposureOf('Investor B')).toBe(naira(50_000_000));
    expect(await world.obligationOf(INVESTEES.alpha.name)).toBe(naira(80_000_000));

    const alerts = await world.openAlerts(INVESTEES.alpha.name);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].rule).toBe('procurement_shortfall');
    expect(alerts[0].data.deviation).toBeCloseTo(0.2, 10);

    expect(await world.visibleInvesteeNames('Investor B')).toEqual([INVESTEES.meridian.name]);
    expect((await world.view('Investor A', INVESTEES.alpha.name)).reports).toHaveLength(1);
    expect((await world.view('Prudent', INVESTEES.alpha.name)).reports).toHaveLength(2);
  });

  it('runs the report lifecycle with history ordering intact', async () => {
    const world = new World(store);
    await world.seedSampleData();
    await world.createDraft('Follow-up', 110, INVESTEES.horizon.name);
    await world.verifyReport();
    await world.publishReport();
    expect(await world.history()).toEqual(['created', 'verified', 'published']);
    const actions = await world.auditActions();
    expect(actions.slice(-3)).toEqual(['report.created', 'report.verified', 'report.published']);
  });
});
