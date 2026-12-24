import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// No incremental cache override for the MVP: pages are dynamic and read from D1.
// If ISR is introduced later, add the R2 incremental cache (needs an R2 bucket binding).
export default defineCloudflareConfig({});
