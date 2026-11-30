import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PublishableContent } from './content.ts';
import { scoreRun } from './scoring.ts';

// AK-4: Für die KI-Kompetenz-Quest ergeben dieselben Antworten dieselben Werte wie die gelieferte Datei.
// Die Erwartungswerte hat die Original-Datei selbst ausgegeben (seed/ki-kompetenz-quest/README.md).
const seed = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../seed/ki-kompetenz-quest/${name}`, import.meta.url), 'utf8'));

interface ReferenceCase {
  name: string;
  answers: Record<string, string>;
  expected: {
    rank: string;
    xp: number;
    percent: number;
    longestStreak: number;
    areas: { name: string; percent: number }[];
    badgesEarned: string[];
    tips: string[];
  };
}

const quest = PublishableContent.parse(seed('content.json'));
const cases: ReferenceCase[] = seed('reference-cases.json');

describe('KI-Kompetenz-Quest gegen die gelieferte Datei', () => {
  it('hat vier Referenzfälle', () => {
    expect(cases.map((c) => c.name)).toEqual(['alles-beste', 'alles-schlechteste', 'gemischt', 'serie-mit-bruch']);
  });

  it.each(cases)('$name', ({ answers, expected }) => {
    const result = scoreRun(quest, answers);
    expect({
      rank: result.rank.name,
      xp: result.xp,
      percent: result.percent,
      longestStreak: result.longestStreak,
      areas: result.areas.map(({ name, percent }) => ({ name, percent })),
      badgesEarned: result.badges.filter((b) => b.earned).map((b) => b.name),
      tips: result.tips.map((t) => t.area ?? '(alle gut)'),
    }).toEqual(expected);
  });
});
