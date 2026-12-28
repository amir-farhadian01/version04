import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15_000,
    hookTimeout: 15_000,
    include: ['routes/**/*.test.ts', 'lib/**/*.test.ts'],
    setupFiles: ['lib/test-support/noPlaceSearch.ts'],
    pool: 'forks',
  },
});
