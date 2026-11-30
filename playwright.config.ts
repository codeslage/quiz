import { defineConfig } from '@playwright/test';

// E2E gegen die mit Compose gestartete Plattform (Plan 01, Teststrategie). Kein reuseExistingServer: Läuft auf
// dem Port schon etwas, bricht der Lauf ab, statt einen fremden Server zu testen (Retro der Webseite).
const PORT = 3100;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    // Eigenes Compose-Projekt: E2E schreibt nie in die lokal gepflegten Daten (eigenes Volume).
    command: 'docker compose -p quiz-e2e up --build',
    url: `http://127.0.0.1:${PORT}/health`,
    reuseExistingServer: false,
    timeout: 300_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 30_000 },
  },
});
