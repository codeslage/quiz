import { describe, expect, it } from 'vitest';
import { errorKind, formatLogLine } from './log.ts';

it('gibt nur den Postgres-Code oder die Fehlerklasse ohne Abfrageparameter aus', () => {
  const cause = Object.assign(new Error('admin@example.org'), { code: '23505' });
  expect(errorKind(new Error('params: admin@example.org', { cause }))).toBe('23505');
  expect(errorKind(new TypeError('admin@example.org'))).toBe('TypeError');
  expect(errorKind({ code: 'admin@example.org' })).toBe('unknown');
});

describe('formatLogLine', () => {
  it('schreibt eine JSON-Zeile mit Stufe, Nachricht und Feldern', () => {
    expect(JSON.parse(formatLogLine('info', 'started', { port: 3100 }))).toEqual({
      level: 'info',
      msg: 'started',
      port: 3100,
    });
  });

  it('schwärzt Gruppen-Codes in Spiellinks', () => {
    const line = formatLogLine('warn', 'rejected', { path: '/q/ki-quest/g/ABCDEFGH23' });
    expect(line).not.toContain('ABCDEFGH23');
    expect(JSON.parse(line).path).toBe('/q/ki-quest/g/[code]');
  });

  it('schwärzt Auswertungs-Tokens, auch in Nachrichten', () => {
    const line = formatLogLine('warn', 'not found: /r/s3cr3t-T0k3n_abc', { path: '/r/s3cr3t-T0k3n_abc?x=1' });
    expect(line).not.toContain('s3cr3t');
    expect(JSON.parse(line)).toMatchObject({ msg: 'not found: /r/[token]', path: '/r/[token]?x=1' });
  });

  it('bleibt gültiges JSON, wenn ein Link in Anführungszeichen steht', () => {
    const line = formatLogLine('warn', 'not found', { error: 'invalid path "/r/abc123" and "/q/quest/g/ABCDE"' });
    expect(JSON.parse(line).error).toBe('invalid path "/r/[token]" and "/q/quest/g/[code]"');
  });

  it('schwärzt Spiel-Codes von AI Heroes', () => {
    const line = formatLogLine('warn', 'not found: /heroes/K7M2QX9P4A', { path: '/heroes/K7M2QX9P4A?x=1' });
    expect(line).not.toContain('K7M2QX9P4A');
    expect(JSON.parse(line)).toMatchObject({ msg: 'not found: /heroes/[code]', path: '/heroes/[code]?x=1' });
  });

  it('schwärzt Berichts-Tokens von AI Heroes', () => {
    const line = formatLogLine('warn', 'not found', { path: '/heroes/r/b3r1cht-T0k3n_xyz' });
    expect(line).not.toContain('b3r1cht');
    expect(JSON.parse(line).path).toBe('/heroes/r/[token]');
  });

  it('lässt Wege der Redaktion und der API von AI Heroes lesbar', () => {
    const line = formatLogLine('warn', 'rejected', { path: '/heroes/admin/groups', api: '/api/heroes/step' });
    expect(JSON.parse(line)).toMatchObject({ path: '/heroes/admin/groups', api: '/api/heroes/step' });
  });
});
