import { revalidatePath } from 'next/cache';
import { getServices } from '@/lib/server/context';
import { getSession } from '@/lib/server/session';
import { AppError } from '@/lib/app/contract';
import { checkEvidenceFile, evidenceKey } from '@/lib/storage/evidence';

/**
 * Evidence upload (Prudent only). Multipart body with `reportId` and `file`.
 * The file goes to blob storage first, then the Evidence row is written
 * through the app layer (which enforces that the report is not published);
 * if that fails the blob is removed again. A route handler rather than a
 * server action because files can be up to 10 MB.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const session = await getSession();
  if (!session || session.role !== 'prudent') return Response.json({ ok: false, message: 'Not allowed.' }, { status: 401 });
  const { id: transactionId } = await ctx.params;

  const form = await request.formData().catch(() => null);
  const reportId = String(form?.get('reportId') ?? '');
  const file = form?.get('file');
  if (!form || !reportId || !(file instanceof File)) return Response.json({ ok: false, message: 'Choose a file to upload.' }, { status: 400 });
  const check = checkEvidenceFile(file);
  if (!check.ok) return Response.json({ ok: false, message: check.message }, { status: 400 });

  const { app, blobs } = await getServices();
  if (!blobs) return Response.json({ ok: false, message: 'File storage is not configured on this deployment.' }, { status: 503 });

  const key = evidenceKey(reportId, file.type, crypto.randomUUID());
  await blobs.put(key, await file.arrayBuffer(), file.type);
  try {
    const evidence = await app.addEvidence(session, { reportId, fileName: file.name, contentType: file.type, sizeBytes: file.size, storageKey: key });
    revalidatePath(`/prudent/transactions/${transactionId}`);
    return Response.json({ ok: true, evidence });
  } catch (e) {
    await blobs.delete(key).catch(() => undefined);
    const message = e instanceof AppError ? e.message : 'The file could not be attached.';
    const status = e instanceof AppError && e.code === 'ACCESS_DENIED' ? 403 : e instanceof AppError && e.code === 'NOT_FOUND' ? 404 : 400;
    return Response.json({ ok: false, message }, { status });
  }
}
