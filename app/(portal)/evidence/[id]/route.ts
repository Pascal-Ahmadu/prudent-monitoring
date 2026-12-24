import { getServices } from '@/lib/server/context';
import { getSession } from '@/lib/server/session';
import { safeFileName } from '@/lib/storage/evidence';

/**
 * Evidence download. Access goes through the app layer: the caller must be
 * able to see the transaction the evidence belongs to (Prudent: all; an
 * investor or investee: only its own, and only on published reports). Out
 * of scope reads are 404, never 403, so existence is not leaked.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const session = await getSession();
  if (!session) return new Response('Unauthorized', { status: 401 });
  const { id } = await ctx.params;

  const { app, store, blobs } = await getServices();
  const row = await store.evidence.get(id);
  if (!row) return new Response('Not found', { status: 404 });
  const report = await store.reports.get(row.reportId);
  if (!report) return new Response('Not found', { status: 404 });

  let visible = false;
  try {
    const view = await app.getTransaction(session, report.transactionId);
    visible = view.evidence.some((e) => e.id === id);
  } catch {
    visible = false;
  }
  if (!visible) return new Response('Not found', { status: 404 });
  if (!blobs) return new Response('File storage is not configured', { status: 503 });

  const blob = await blobs.get(row.storageKey);
  if (!blob) return new Response('Not found', { status: 404 });
  return new Response(blob.body, {
    headers: {
      'content-type': row.contentType,
      'content-length': String(blob.size),
      'content-disposition': `inline; filename="${safeFileName(row.fileName)}"`,
      'cache-control': 'private, no-store',
    },
  });
}
