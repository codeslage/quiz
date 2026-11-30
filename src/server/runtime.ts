import { createDb, type Db } from '../db/client.ts';
import { loadConfig, loadPublicConfig } from './config.ts';

// Eine Datenbankverbindung je Prozess (ADR 0004: eine Instanz), erst beim ersten Bedarf angelegt.
let db: Db | undefined;

export function getDb(): Db {
  db ??= createDb(loadConfig(process.env).databaseUrl);
  return db;
}

export function getPublicConfig(): { privacyUrl: string } {
  return loadPublicConfig(process.env);
}
