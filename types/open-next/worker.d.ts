/**
 * Type stub for the OpenNext-generated Worker (`.open-next/worker.js`), which
 * only exists after `opennextjs-cloudflare build`. The `@open-next/worker.js`
 * path alias in tsconfig.json resolves to the real file when it is present and
 * falls back to this stub otherwise, so `tsc` passes on a fresh checkout and
 * `wrangler` (esbuild, same alias) bundles the real module at deploy time.
 */

declare const handler: ExportedHandler<CloudflareEnv>;
export default handler;

export declare const DOQueueHandler: unknown;
export declare const DOShardedTagCache: unknown;
export declare const BucketCachePurge: unknown;
