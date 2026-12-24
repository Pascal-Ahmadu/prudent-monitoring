/**
 * Per-request composition root for the Next.js adapter. Builds the Store,
 * MonitoringApp and AuthService over the Cloudflare D1 binding once per
 * request (React cache) so every server component and action shares them.
 */

import 'server-only';
import { cache } from 'react';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { MonitoringApp } from '@/lib/app/contract';
import { createMonitoringApp } from '@/lib/app/monitoring-app';
import type { Store } from '@/lib/app/ports';
import { randomIds, systemClock } from '@/lib/app/runtime';
import { type AuthService, createAuthService } from '@/lib/auth/session';
import { createD1Store } from '@/lib/db/d1';

export interface Services {
  store: Store;
  app: MonitoringApp;
  auth: AuthService;
}

export const getServices = cache(async (): Promise<Services> => {
  const { env } = await getCloudflareContext({ async: true });
  const store = createD1Store(env.DB);
  return {
    store,
    app: createMonitoringApp({ store, clock: systemClock, ids: randomIds }),
    auth: createAuthService({ store, clock: systemClock }),
  };
});
