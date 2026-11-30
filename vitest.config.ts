import { defineConfig } from 'vitest/config';

// „unit“ läuft überall ohne Dienste (auch im CWK-Job „Tests“), „integration“ braucht eine Postgres
// unter DATABASE_URL (lokal per Compose, in der CI als Service-Container; Plan 01, Teststrategie).
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['src/**/*.test.ts'], exclude: ['src/**/*.int.test.ts'] } },
      {
        test: {
          name: 'integration',
          include: ['src/**/*.int.test.ts'],
          globalSetup: ['src/server/test-setup.ts'],
          fileParallelism: false,
        },
      },
    ],
  },
});
