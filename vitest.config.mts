import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

// Pure-logic tests only (lib/domain, lib/access). No DOM, no React.
// UI and async server components are covered by the Playwright smoke test instead.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
