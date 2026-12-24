import { describe, expect, it } from 'vitest';
import { EVIDENCE_MAX_BYTES } from '@/lib/app/contract';
import { memoryBlobStore, r2BlobStore } from '@/lib/storage/blob';
import { checkEvidenceFile, evidenceKey, safeFileName } from '@/lib/storage/evidence';

describe('checkEvidenceFile', () => {
  it('accepts the allowed image and PDF types within the size limit', () => {
    expect(checkEvidenceFile({ name: 'site.jpg', type: 'image/jpeg', size: 1024 })).toEqual({ ok: true });
    expect(checkEvidenceFile({ name: 'scan.pdf', type: 'application/pdf', size: EVIDENCE_MAX_BYTES })).toEqual({ ok: true });
  });

  it('rejects other types, empty files and oversize files with a readable message', () => {
    expect(checkEvidenceFile({ name: 'x.exe', type: 'application/octet-stream', size: 10 }).message).toMatch(/Only JPEG/);
    expect(checkEvidenceFile({ name: 'x.png', type: 'image/png', size: 0 }).message).toMatch(/empty/);
    expect(checkEvidenceFile({ name: 'x.png', type: 'image/png', size: EVIDENCE_MAX_BYTES + 1 }).message).toMatch(/10 MB/);
    expect(checkEvidenceFile({ name: '  ', type: 'image/png', size: 10 }).message).toMatch(/Choose a file/);
  });
});

describe('evidenceKey and safeFileName', () => {
  it('builds an opaque key under the report with the right extension', () => {
    expect(evidenceKey('rpt-1', 'application/pdf', 'abc')).toBe('evidence/rpt-1/abc.pdf');
    expect(evidenceKey('rpt-1', 'image/webp', 'abc')).toBe('evidence/rpt-1/abc.webp');
    expect(evidenceKey('rpt-1', 'weird/type', 'abc')).toBe('evidence/rpt-1/abc.bin');
  });

  it('keeps download names safe for a header', () => {
    expect(safeFileName('site visit; rm -rf /.pdf')).toBe('site visit_ rm -rf _.pdf');
    expect(safeFileName('///')).toBe('evidence');
  });
});

describe('blob stores', () => {
  it('memory store round-trips a blob', async () => {
    const store = memoryBlobStore();
    const body = new TextEncoder().encode('hello').buffer as ArrayBuffer;
    await store.put('k', body, 'text/plain');
    const got = await store.get('k');
    expect(got?.contentType).toBe('text/plain');
    expect(got?.size).toBe(5);
    await store.delete('k');
    expect(await store.get('k')).toBeNull();
  });

  it('r2 adapter maps put/get/delete onto the bucket API', async () => {
    const calls: string[] = [];
    const objects = new Map<string, { body: ReadableStream; size: number; httpMetadata?: { contentType?: string } }>();
    const bucket = {
      async put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }) {
        calls.push(`put ${key} ${options?.httpMetadata?.contentType}`);
        objects.set(key, { body: new Blob([value]).stream(), size: value.byteLength, httpMetadata: options?.httpMetadata });
      },
      async get(key: string) {
        calls.push(`get ${key}`);
        return objects.get(key) ?? null;
      },
      async delete(key: string) {
        calls.push(`delete ${key}`);
        objects.delete(key);
      },
    };
    const store = r2BlobStore(bucket);
    await store.put('a', new Uint8Array([1, 2, 3]).buffer, 'image/png');
    const got = await store.get('a');
    expect(got?.size).toBe(3);
    expect(got?.contentType).toBe('image/png');
    expect(await store.get('missing')).toBeNull();
    await store.delete('a');
    expect(calls).toEqual(['put a image/png', 'get a', 'get missing', 'delete a']);
  });
});
