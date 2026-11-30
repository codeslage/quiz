import type { Db } from '../db/client.ts';
import { log } from './log.ts';

export interface HealthResult {
  status: 200 | 503;
  body: { status: 'ok' | 'database unavailable' };
}

export async function checkHealth(db: Db): Promise<HealthResult> {
  try {
    await db.sql`select 1`;
    return { status: 200, body: { status: 'ok' } };
  } catch (error) {
    log.error('health check: database unavailable', { error: error instanceof Error ? error.message : String(error) });
    return { status: 503, body: { status: 'database unavailable' } };
  }
}
