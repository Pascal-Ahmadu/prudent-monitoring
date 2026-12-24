import { defineConfig } from 'drizzle-kit';

// Migrations are generated here and applied with `wrangler d1 migrations apply`
// (local or --remote), so the same SQL runs in tests, local dev and production.
export default defineConfig({
  dialect: 'sqlite',
  schema: './lib/db/schema.ts',
  out: './drizzle/migrations',
  strict: true,
  verbose: true,
});
