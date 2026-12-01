import { describe, expect, it } from 'vitest';
import { compare, summarize, type RunRecord } from './aggregate.ts';
import type { RunResult } from './scoring.ts';

// AK-9 (Vergleich ab 5 anderen, 5-%-Schritte), AK-10/AK-11 (Gruppenauswertung, Mindestzahl), AK-18 (Admin ohne).
function result(percent: number, a: number, b: number, rank = 'Neu'): RunResult {
  return {
    percent,
    areas: [
      { id: 'a', name: 'Bereich A', percent: a },
      { id: 'b', name: 'Bereich B', percent: b },
    ],
    rank: { name: rank, text: '' },
    xp: null,
    longestStreak: null,
    badges: [],
    tips: [],
  };
}

const record = (r: RunResult, answers: Record<string, string> = { q1: 'q1-1' }): RunRecord => ({ result: r, answers });

describe('compare', () => {
  it('zeigt unter 5 anderen Durchgängen keine Werte', () => {
    const others = [result(40, 40, 40), result(50, 50, 50), result(60, 60, 60), result(70, 70, 70)];
    expect(compare(others)).toEqual({ count: 4, average: null });
  });

  it('rundet den Durchschnitt ab 5 anderen auf 5-Prozent-Schritte', () => {
    const others = [result(41, 10, 80), result(43, 20, 80), result(44, 30, 81), result(46, 40, 82), result(48, 50, 83)];
    expect(compare(others)).toEqual({
      count: 5,
      average: {
        percent: 45,
        areas: [
          { id: 'a', name: 'Bereich A', percent: 30 },
          { id: 'b', name: 'Bereich B', percent: 80 },
        ],
      },
    });
  });
});

describe('summarize', () => {
  const runs = [
    record(result(80, 80, 80, 'Fortgeschritten'), { q1: 'q1-1' }),
    record(result(20, 20, 20), { q1: 'q1-2' }),
    record(result(30, 30, 30), { q1: 'q1-2' }),
  ];

  it('liefert Anzahl, Rang-Verteilung, Bereiche und Antwortverteilung', () => {
    expect(summarize(runs, 0)).toEqual({
      count: 3,
      values: {
        ranks: { Fortgeschritten: 1, Neu: 2 },
        areas: [
          { id: 'a', name: 'Bereich A', percent: 45 },
          { id: 'b', name: 'Bereich B', percent: 45 },
        ],
        answers: { q1: { 'q1-1': 1, 'q1-2': 2 } },
      },
    });
  });

  it('zeigt unter der Mindestzahl nur die Anzahl', () => {
    expect(summarize(runs, 5)).toEqual({ count: 3, values: null });
  });

  it('kommt mit null Durchgängen zurecht', () => {
    expect(summarize([], 0)).toEqual({ count: 0, values: null });
  });
});
