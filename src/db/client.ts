import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.ts';

export interface DbOptions {
  connectTimeoutSeconds?: number;
}

export function createDb(url: string, options: DbOptions = {}) {
  const sql = postgres(url, { connect_timeout: options.connectTimeoutSeconds ?? 10, onnotice: () => undefined });
  return { orm: drizzle(sql, { schema }), sql, close: () => sql.end({ timeout: 5 }) };
}

export type Db = ReturnType<typeof createDb>;
