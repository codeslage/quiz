import { describe, expect, it } from 'vitest';
import { loadAuthConfig, loadConfig, loadHeroesConfig, loadPublicConfig } from './config.ts';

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

describe('loadPublicConfig', () => {
  it('liest die Adresse der Datenschutzerklärung', () => {
    expect(loadPublicConfig({ PRIVACY_URL: 'https://codeslage.de/datenschutz/' })).toEqual({
      privacyUrl: 'https://codeslage.de/datenschutz/',
      rateLimitPublic: 10,
      rateLimitGroup: 60,
      trustProxy: false,
    });
  });

  it('lehnt fehlende oder unsichere Adressen ab', () => {
    expect(() => loadPublicConfig({})).toThrow(/PRIVACY_URL/);
    expect(() => loadPublicConfig({ PRIVACY_URL: 'javascript:alert(1)' })).toThrow(/PRIVACY_URL/);
  });
});

describe('loadPublicConfig: Rate-Limit', () => {
  const base = { PRIVACY_URL: 'https://codeslage.de/datenschutz/' };

  it('liest Grenze und Proxy-Schalter', () => {
    expect(loadPublicConfig({ ...base, RATE_LIMIT_PUBLIC: '25', TRUST_PROXY: 'true' })).toMatchObject({
      rateLimitPublic: 25,
      trustProxy: true,
    });
  });

  it('nennt ungültige Werte mit Namen', () => {
    expect(() => loadPublicConfig({ ...base, RATE_LIMIT_PUBLIC: 'abc' })).toThrow(/RATE_LIMIT_PUBLIC/);
    expect(() => loadPublicConfig({ ...base, TRUST_PROXY: 'ja' })).toThrow(/TRUST_PROXY/);
  });
});

describe('loadAuthConfig', () => {
  const env = {
    BETTER_AUTH_SECRET: 'x'.repeat(32),
    BETTER_AUTH_URL: 'http://127.0.0.1:3100',
    GOOGLE_CLIENT_ID: 'client-id',
    GOOGLE_CLIENT_SECRET: 'client-secret',
    ADMIN_EMAILS: 'ADMIN@example.org, zweite@example.org',
  };

  it('liest die Einstellungen und normalisiert die erlaubten Adressen', () => {
    expect(loadAuthConfig(env)).toEqual({
      secret: 'x'.repeat(32),
      baseUrl: 'http://127.0.0.1:3100',
      googleClientId: 'client-id',
      googleClientSecret: 'client-secret',
      adminEmails: ['admin@example.org', 'zweite@example.org'],
    });
  });

  it('nennt fehlende oder ungültige Werte mit Namen, ohne Werte', () => {
    expect(() => loadAuthConfig({ ...env, BETTER_AUTH_SECRET: 'kurz' })).toThrow(/BETTER_AUTH_SECRET/);
    expect(() => loadAuthConfig({ ...env, ADMIN_EMAILS: 'keine-adresse' })).toThrow(/ADMIN_EMAILS/);
    expect(() => loadAuthConfig({ ...env, GOOGLE_CLIENT_SECRET: '' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('client-secret') }),
    );
  });
});

describe('loadHeroesConfig', () => {
  const env = { HEROES_TEAM_EMAILS: 'Team@example.com, zweite@example.org' };

  it('liest die Adressen klein geschrieben und getrimmt, Demo standardmäßig aus', () => {
    expect(loadHeroesConfig(env)).toEqual({
      teamEmails: ['team@example.com', 'zweite@example.org'],
      demo: false,
      burstLimit: 50,
    });
  });

  it('liest die Meldeschwelle für Abschlüsse je Fenster', () => {
    expect(loadHeroesConfig({ ...env, HEROES_BURST_LIMIT: '20' }).burstLimit).toBe(20);
    expect(loadHeroesConfig({ ...env, HEROES_BURST_LIMIT: '1' }).burstLimit).toBe(1);
  });

  it('lehnt eine ungültige Meldeschwelle ab, statt sie zu reparieren', () => {
    for (const value of ['0', '-5', '2.5', 'viele', '', '100001']) {
      expect(() => loadHeroesConfig({ ...env, HEROES_BURST_LIMIT: value })).toThrow(/HEROES_BURST_LIMIT/);
    }
  });

  it('liest HEROES_DEMO nur als true oder false', () => {
    expect(loadHeroesConfig({ ...env, HEROES_DEMO: 'true' }).demo).toBe(true);
    expect(loadHeroesConfig({ ...env, HEROES_DEMO: 'false' }).demo).toBe(false);
    expect(() => loadHeroesConfig({ ...env, HEROES_DEMO: 'ja' })).toThrow(/HEROES_DEMO/);
  });

  it('nennt eine fehlende oder leere Liste mit Namen', () => {
    expect(() => loadHeroesConfig({})).toThrow(/HEROES_TEAM_EMAILS/);
    expect(() => loadHeroesConfig({ HEROES_TEAM_EMAILS: '' })).toThrow(/HEROES_TEAM_EMAILS/);
  });

  it('lehnt eine ungültige Adresse in der Liste ab', () => {
    expect(() => loadHeroesConfig({ HEROES_TEAM_EMAILS: 'team@example.com, keine-adresse' })).toThrow(
      /HEROES_TEAM_EMAILS/,
    );
  });
});
