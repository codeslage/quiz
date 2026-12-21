import { describe, expect, it } from 'vitest';
import { createBurstCounter } from './burst.ts';

function setup(limit = 50, windowMs = 60_000) {
  let time = 1_000;
  const counter = createBurstCounter({ limit, windowMs, now: () => time });
  return { counter, advance: (ms: number) => (time += ms) };
}

function record(counter: ReturnType<typeof createBurstCounter>, groupId: string, times: number): boolean[] {
  return Array.from({ length: times }, () => counter.record(groupId));
}

describe('createBurstCounter', () => {
  it('meldet falsch bis 49 Abschlüsse und wahr ab dem 50.', () => {
    const { counter } = setup();
    expect(record(counter, 'g1', 49).some(Boolean)).toBe(false);
    expect(counter.record('g1')).toBe(true);
    expect(counter.record('g1')).toBe(true);
  });

  it('beginnt nach Ablauf des Fensters von vorn', () => {
    const { counter, advance } = setup(3, 1_000);
    record(counter, 'g1', 3);
    advance(1_000);
    expect(counter.record('g1')).toBe(false);
    expect(counter.record('g1')).toBe(false);
    expect(counter.record('g1')).toBe(true);
  });

  it('zählt innerhalb des Fensters weiter', () => {
    const { counter, advance } = setup(3, 1_000);
    record(counter, 'g1', 2);
    advance(999);
    expect(counter.record('g1')).toBe(true);
  });

  it('zählt Gruppen getrennt', () => {
    const { counter } = setup(2);
    record(counter, 'g1', 2);
    expect(counter.record('g2')).toBe(false);
    expect(counter.record('g1')).toBe(true);
  });
});
