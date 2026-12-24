/**
 * Blob storage port for evidence files, with an R2 adapter and an in-memory
 * one for tests. Keys are opaque to callers; the domain only stores them.
 */

export interface StoredBlob {
  body: ReadableStream | ArrayBuffer;
  contentType: string;
  size: number;
}

export interface BlobStore {
  put(key: string, body: ArrayBuffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredBlob | null>;
  delete(key: string): Promise<void>;
}

/** Minimal slice of the R2Bucket API we rely on, so tests can fake it without the Workers types. */
export interface R2Like {
  put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; size: number; httpMetadata?: { contentType?: string } } | null>;
  delete(key: string): Promise<void>;
}

export function r2BlobStore(bucket: R2Like): BlobStore {
  return {
    async put(key, body, contentType) {
      await bucket.put(key, body, { httpMetadata: { contentType } });
    },
    async get(key) {
      const obj = await bucket.get(key);
      if (!obj) return null;
      return { body: obj.body, size: obj.size, contentType: obj.httpMetadata?.contentType ?? 'application/octet-stream' };
    },
    async delete(key) {
      await bucket.delete(key);
    },
  };
}

export function memoryBlobStore(): BlobStore & { keys(): string[] } {
  const items = new Map<string, { body: ArrayBuffer; contentType: string }>();
  return {
    async put(key, body, contentType) {
      items.set(key, { body, contentType });
    },
    async get(key) {
      const item = items.get(key);
      return item ? { body: item.body, contentType: item.contentType, size: item.body.byteLength } : null;
    },
    async delete(key) {
      items.delete(key);
    },
    keys: () => [...items.keys()],
  };
}
