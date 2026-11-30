import type { Answers, RunResult } from './scoring.ts';

// Zusammenfassung vieler Durchgänge einer Quiz-Version (AK-9 bis AK-11, AK-18). Werte werden auf 5-Prozent-Schritte
// gerundet, damit sich einzelne Ergebnisse bei wiederholtem Spielen nicht zurückrechnen lassen (Spec, Frage 3).
// Unter der Mindestzahl gibt es nur die Anzahl, keine Werte.
export interface RunRecord {
  result: RunResult;
  answers: Answers;
}

type AreaAverage = RunResult['areas'][number];

export interface Comparison {
  count: number;
  average: { percent: number; areas: AreaAverage[] } | null;
}

const MIN_RUNS = 5;

const round5 = (value: number) => Math.round(value / 5) * 5;
const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

function areaAverages(results: RunResult[]): AreaAverage[] {
  const first = results[0]?.areas ?? [];
  return first.map(({ id, name }) => ({
    id,
    name,
    percent: round5(mean(results.map((r) => r.areas.find((a) => a.id === id)?.percent ?? 0))),
  }));
}

function tally<T extends string>(values: T[]): Record<string, number> {
  return values.reduce<Record<string, number>>(
    (counts, value) => ({ ...counts, [value]: (counts[value] ?? 0) + 1 }),
    {},
  );
}

function answerDistribution(runs: RunRecord[]): Record<string, Record<string, number>> {
  const questionIds = [...new Set(runs.flatMap((r) => Object.keys(r.answers)))];
  return Object.fromEntries(
    questionIds.map((q) => [q, tally(runs.flatMap((r) => (r.answers[q] ? [r.answers[q]] : [])))]),
  );
}

// Vergleich auf der Ergebnisseite: Durchschnitt gesamt und je Bereich, ohne Antwortverteilung (Spec, Frage 5).
export function compare(others: RunResult[], minCount = MIN_RUNS): Comparison {
  if (others.length < minCount || others.length === 0) return { count: others.length, average: null };
  return {
    count: others.length,
    average: { percent: round5(mean(others.map((r) => r.percent))), areas: areaAverages(others) },
  };
}

// Auswertung für Kunden (Mindestzahl 5) und Admin (Mindestzahl 0): Anzahl, Ränge, Bereiche, Antworten je Frage.
export function summarize(runs: RunRecord[], minCount: number) {
  if (runs.length === 0 || runs.length < minCount) return { count: runs.length, values: null };
  const results = runs.map((r) => r.result);
  return {
    count: runs.length,
    values: {
      ranks: tally(results.map((r) => r.rank.name)),
      areas: areaAverages(results),
      answers: answerDistribution(runs),
    },
  };
}
