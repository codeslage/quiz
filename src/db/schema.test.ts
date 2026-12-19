import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import * as schema from './schema.ts';

// AK-6: keine Spalten, mit denen sich Spielende wiedererkennen ließen, und keine Freitexte von Spielenden.
const forbidden = /ip|address|agent|device|fingerprint|email|name|comment|free_?text/i;

// AK-33: AI Heroes speichert keine Einzelspiele dauerhaft. Geprüft werden die Wortteile der Spaltennamen, damit z. B.
// `recipient` nicht als „ip“ gilt. `play_code` (Spiellink) und `first_plays` (Anzahl) sind erlaubt.
const forbiddenHeroParts = new Set([
  ...['answer', 'answers', 'response', 'responses', 'run', 'runs', 'result', 'results', 'profile', 'profiles'],
  ...['card', 'cards', 'ip', 'address', 'agent', 'device', 'fingerprint', 'session', 'user'],
  ...['played', 'time', 'duration', 'seconds', 'started', 'finished', 'completed'],
]);

const tables = Object.values(schema).map((table) => getTableConfig(table));
const heroTables = tables.filter((table) => table.name.startsWith('hero_'));
const columnsOf = (name: string) => tables.find((table) => table.name === name)?.columns ?? [];

describe('Datenbankschema', () => {
  it('enthält die Tabellen aus dem Plan', () => {
    // Seit T-19 kommen die Tabellen des Admin-Logins dazu (ADR 0002), seit Spec 02 die von AI Heroes (T-09).
    expect(tables.map((table) => table.name).sort()).toEqual([
      'auth_account',
      'auth_session',
      'auth_user',
      'auth_verification',
      'groups',
      'hero_contact_shares',
      'hero_contacts',
      'hero_content_versions',
      'hero_customers',
      'hero_groups',
      'hero_reports',
      'hero_saved_games',
      'hero_tallies',
      'hero_totals',
      'quiz_versions',
      'quizzes',
      'runs',
    ]);
  });

  it('speichert zu Durchgängen nichts, was Personen erkennbar macht', () => {
    const columns = columnsOf('runs').map((column) => column.name);
    expect(columns).toEqual(['id', 'quiz_version_id', 'group_id', 'answers', 'result', 'created_at']);
    expect(columns.filter((name) => forbidden.test(name))).toEqual([]);
  });
});

describe('Datenbankschema von AI Heroes', () => {
  it('erlaubt Einzelantworten ausschließlich im befristeten Spielstand (AK-33)', () => {
    const found = heroTables.flatMap((table) =>
      table.columns
        .filter((column) => column.name.split('_').some((part) => forbiddenHeroParts.has(part)))
        .map((column) => `${table.name}.${column.name}`),
    );
    // AK-33 erlaubt nur auf Wunsch gespeicherte Antworten ohne Gruppenbezug (AK-39, ADR 0010).
    expect(found).toEqual(['hero_saved_games.answers']);
    expect(columnsOf('hero_saved_games').map((column) => column.name)).toEqual([
      'code_hash',
      'rotation',
      'answers',
      'expires_at',
    ]);
  });

  it('zählt in AI Heroes nur Zellen und Gesamtzahl, ohne Zeitstempel (ADR 0007)', () => {
    expect(columnsOf('hero_tallies').map((column) => column.name)).toEqual([
      'group_id',
      'role',
      'dimension',
      'level',
      'count',
    ]);
    expect(columnsOf('hero_totals').map((column) => column.name)).toEqual(['group_id', 'first_plays']);
  });

  it('verknüpft Kontaktanfragen nur mit dem Kunden, nicht mit Gruppe oder Inhaltsstand (ADR 0008)', () => {
    const contactColumns = columnsOf('hero_contacts').map((column) => column.name);
    expect(contactColumns).toContain('customer_id');
    expect(contactColumns.filter((name) => /group|content|version/.test(name))).toEqual([]);
  });
});
