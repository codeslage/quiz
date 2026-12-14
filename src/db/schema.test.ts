import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import * as schema from './schema.ts';

// AK-6: keine Spalten, mit denen sich Spielende wiedererkennen ließen, und keine Freitexte von Spielenden.
const forbidden = /ip|address|agent|device|fingerprint|email|name|comment|free_?text/i;

describe('Datenbankschema', () => {
  const tables = Object.values(schema).map((table) => getTableConfig(table));

  it('enthält die Tabellen aus dem Plan', () => {
    // Seit T-19 kommen die Tabellen des Admin-Logins dazu (ADR 0002).
    expect(tables.map((table) => table.name).sort()).toEqual([
      'auth_account',
      'auth_session',
      'auth_user',
      'auth_verification',
      'groups',
      'quiz_versions',
      'quizzes',
      'runs',
    ]);
  });

  it('speichert zu Durchgängen nichts, was Personen erkennbar macht', () => {
    const runs = tables.find((table) => table.name === 'runs');
    const columns = runs?.columns.map((column) => column.name) ?? [];
    expect(columns).toEqual(['id', 'quiz_version_id', 'group_id', 'answers', 'result', 'created_at']);
    expect(columns.filter((name) => forbidden.test(name))).toEqual([]);
  });
});
