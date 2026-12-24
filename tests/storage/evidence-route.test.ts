import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@/lib/domain/types';
import { memoryBlobStore } from '@/lib/storage/blob';
import { World } from '../support/world';

/**
 * The upload route end to end over the in-memory app and blob store: auth,
 * validation, the blob written before the record, and the blob removed again
 * when the app layer refuses the record.
 */

let world: World;
let blobs: ReturnType<typeof memoryBlobStore>;
let session: Session | null;

vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('@/lib/server/session', () => ({ getSession: async () => session }));
vi.mock('@/lib/server/context', () => ({ getServices: async () => ({ app: world.app, store: world.store, blobs }) }));

const { POST } = await import('@/app/(portal)/prudent/transactions/[id]/evidence/route');

const upload = (reportId: string, file: File | null) => {
  const body = new FormData();
  body.set('reportId', reportId);
  if (file) body.set('file', file);
  return POST(new Request('http://test/prudent/transactions/txn/evidence', { method: 'POST', body }), { params: Promise.resolve({ id: 'txn' }) });
};
const png = (name = 'site.png', size = 10) => new File([new Uint8Array(size)], name, { type: 'image/png' });

describe('evidence upload route', () => {
  beforeEach(async () => {
    world = new World();
    await world.seedSampleData();
    blobs = memoryBlobStore();
    session = world.prudent;
  });

  it('stores the blob and attaches it to a draft report', async () => {
    const txn = world.transactionOf('Horizon Trading');
    const draft = await world.app.createDraftReport(world.prudent, { transactionId: txn, title: 'Visit', narrative: 'n' });
    const res = await upload(draft.id, png('depot.png', 2048));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; evidence: { fileName: string; storageKey: string; sizeBytes: number } };
    expect(json.ok).toBe(true);
    expect(json.evidence.fileName).toBe('depot.png');
    expect(json.evidence.sizeBytes).toBe(2048);
    expect(blobs.keys()).toEqual([json.evidence.storageKey]);
    const view = await world.app.getTransaction(world.prudent, txn);
    expect(view.evidence.map((e) => e.fileName)).toEqual(['depot.png']);
  });

  it('refuses non-Prudent callers before touching storage', async () => {
    session = world.session('Investor A');
    const res = await upload('rpt-1', png());
    expect(res.status).toBe(401);
    expect(blobs.keys()).toEqual([]);
  });

  it('rejects disallowed types and missing files', async () => {
    const bad = await upload('rpt-1', new File([new Uint8Array(5)], 'x.exe', { type: 'application/octet-stream' }));
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { message: string }).message).toMatch(/Only JPEG/);
    const none = await upload('rpt-1', null);
    expect(none.status).toBe(400);
    expect(blobs.keys()).toEqual([]);
  });

  it('removes the blob again when the record cannot be written (unknown report)', async () => {
    const res = await upload('rpt-does-not-exist', png());
    expect(res.status).toBe(404);
    expect(blobs.keys()).toEqual([]);
  });

  it('accepts evidence on a published report and records it in the report history', async () => {
    const txn = world.transactionOf('Alpha Commodities');
    const published = (await world.app.getTransaction(world.prudent, txn)).reports.find((r) => r.status === 'published')!;
    const res = await upload(published.id, png());
    expect(res.status).toBe(200);
    expect(blobs.keys()).toHaveLength(1);
    const events = await world.store.reportEvents.where({ reportId: published.id });
    expect(events.some((e) => e.type === 'amended' && e.note?.startsWith('Evidence attached'))).toBe(true);
  });

  it('says so when storage is not configured', async () => {
    blobs = null as unknown as ReturnType<typeof memoryBlobStore>;
    const res = await upload('rpt-1', png());
    expect(res.status).toBe(503);
  });
});
