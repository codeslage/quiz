import { describe, expect, it } from 'vitest';
import { clientIp } from './client-ip.ts';

// AK-20: Quelle ist die Adresse der Verbindung; X-Forwarded-For nur, wenn TRUST_PROXY gesetzt ist. Dann zählt der
// letzte Eintrag: Den hat der vertraute Proxy angehängt, frühere Einträge kann der Client selbst setzen.
// Adressen aus den Dokumentationsbereichen nach RFC 5737.
const request = (forwarded?: string) =>
  new Request('http://x/', { headers: forwarded ? { 'x-forwarded-for': forwarded } : {} });

describe('clientIp', () => {
  it('nimmt die Verbindung, wenn dem Proxy nicht vertraut wird', () => {
    expect(clientIp(request('198.51.100.7'), '203.0.113.9', false)).toBe('203.0.113.9');
  });

  it('nimmt hinter einem vertrauten Proxy den letzten Eintrag, nicht einen vom Client vorgegebenen', () => {
    expect(clientIp(request('192.0.2.66, 198.51.100.7'), '192.0.2.1', true)).toBe('198.51.100.7');
  });

  it('fällt ohne Header auf die Verbindung zurück', () => {
    expect(clientIp(request(), '203.0.113.9', true)).toBe('203.0.113.9');
  });
});
