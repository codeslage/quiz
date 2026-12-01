import { describe, expect, it } from 'vitest';
import { formatLogLine } from './log.ts';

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
});
