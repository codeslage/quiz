import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rate-limit.ts';

// AK-20: feste Stundenfenster je Quelle, Zähler nur im Speicher (ADR 0004).
const HOUR = 60 * 60 * 1000;

function limiter(limit = 10) {
  let now = 0;
  const rl = createRateLimiter({ limit, windowMs: HOUR, now: () => now });
  return { rl, advance: (ms: number) => (now += ms) };
}

describe('createRateLimiter', () => {
  it('lässt die Grenze zu und lehnt die nächste Einsendung ab', () => {
    const { rl } = limiter();
    const results = Array.from({ length: 11 }, () => rl.allow('203.0.113.9'));
    expect(results.filter(Boolean)).toHaveLength(10);
    expect(results[10]).toBe(false);
  });

  it('zählt Quellen getrennt', () => {
    const { rl } = limiter(1);
    expect(rl.allow('a')).toBe(true);
    expect(rl.allow('b')).toBe(true);
    expect(rl.allow('a')).toBe(false);
  });

  it('beginnt nach Ablauf des Fensters neu und vergisst alte Einträge', () => {
    const { rl, advance } = limiter(1);
    rl.allow('a');
    expect(rl.allow('a')).toBe(false);
    advance(HOUR);
    expect(rl.size()).toBe(1);
    expect(rl.allow('b')).toBe(true);
    expect(rl.size()).toBe(1);
    expect(rl.allow('a')).toBe(true);
  });
});
