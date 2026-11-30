import { createDb, type Db } from '../db/client.ts';
import { loadConfig } from './config.ts';

// Eine Datenbankverbindung je Prozess (ADR 0004: eine Instanz), erst beim ersten Bedarf angelegt.
let db: Db | undefined;

export function getDb(): Db {
  db ??= createDb(loadConfig(process.env).databaseUrl);
  return db;
}
