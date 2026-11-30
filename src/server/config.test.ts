import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('liest eine gültige Umgebung', () => {
    expect(loadConfig({ DATABASE_URL: 'postgres://quiz:secret@localhost:5433/quiz' })).toEqual({
      databaseUrl: 'postgres://quiz:secret@localhost:5433/quiz',
    });
  });

  it('nennt die fehlende Variable', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it('lehnt eine ungültige Adresse ab, statt sie zu reparieren', () => {
    expect(() => loadConfig({ DATABASE_URL: 'mysql://localhost/quiz' })).toThrow(/DATABASE_URL/);
  });

  it('zeigt das Passwort nicht in der Fehlermeldung', () => {
    expect(() => loadConfig({ DATABASE_URL: 'mysql://quiz:geheim@localhost/quiz' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('geheim') }),
    );
  });
});
