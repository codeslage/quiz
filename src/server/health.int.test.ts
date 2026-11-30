import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/client.ts';
import { checkHealth } from './health.ts';

// Integration gegen eine echte Postgres (lokal per Compose, in der CI als Service), AK-25.
const databaseUrl = process.env.DATABASE_URL ?? '';
const db = createDb(databaseUrl);
const unreachable = createDb('postgres://quiz:quiz@127.0.0.1:1/quiz', { connectTimeoutSeconds: 1 });

afterAll(async () => {
  await db.close();
  await unreachable.close();
});

describe('checkHealth', () => {
  it('meldet ok, wenn die Datenbank antwortet', async () => {
    expect(await checkHealth(db)).toEqual({ status: 200, body: { status: 'ok' } });
  });

  it('meldet 503, wenn die Datenbank nicht erreichbar ist', async () => {
    expect(await checkHealth(unreachable)).toEqual({ status: 503, body: { status: 'database unavailable' } });
  });
});
