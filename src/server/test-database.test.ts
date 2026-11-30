import { describe, expect, it } from 'vitest';
import { testDatabaseUrl } from './test-database.ts';

describe('testDatabaseUrl', () => {
  it('hängt _test an den Datenbanknamen', () => {
    expect(testDatabaseUrl('postgres://quiz:pw@127.0.0.1:5433/quiz')).toBe(
      'postgres://quiz:pw@127.0.0.1:5433/quiz_test',
    );
  });

  it('lehnt unerwartete Datenbanknamen ab', () => {
    expect(() => testDatabaseUrl('postgres://quiz:pw@127.0.0.1:5433/quiz;drop')).toThrow(/Datenbankname/);
  });
});
