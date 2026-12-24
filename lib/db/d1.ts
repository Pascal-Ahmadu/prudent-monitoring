import { drizzle } from 'drizzle-orm/d1';
import type { Store } from '@/lib/app/ports';
import { createDrizzleStore } from './drizzle-store';
import { schema } from './schema';

/** Production Store over a Cloudflare D1 binding. */
export function createD1Store(d1: D1Database): Store {
  return createDrizzleStore(drizzle(d1, { schema }));
}
