import type { QuizContent } from './content.ts';

type Question = QuizContent['questions'][number];

// Frage mit Antworten in der angegebenen Reihenfolge; Antwort-IDs sind <frage>-1, <frage>-2, …
function question(id: string, areaId: string, answers: [string, number][]): Question {
  return {
    id,
    areaId,
    text: `Frage ${id}?`,
    explanation: `Weil ${id}.`,
    answers: answers.map(([text, points], i) => ({ id: `${id}-${i + 1}`, text, points })),
  };
}

// Kleines, gültiges Quiz für Unit-Tests: zwei Bereiche, drei Fragen.
export function sampleQuiz(): QuizContent {
  return {
    intro: 'Kurzes Test-Quiz.',
    disclaimer: 'Nur zur Orientierung.',
    areas: [
      { id: 'a', name: 'Bereich A', badge: 'A-Abzeichen', tip: 'Übe A.' },
      { id: 'b', name: 'Bereich B', badge: 'B-Abzeichen', tip: 'Übe B.' },
    ],
    questions: [
      question('q1', 'a', [
        ['gut', 3],
        ['halb', 1],
        ['schlecht', 0],
      ]),
      question('q2', 'a', [
        ['gut', 3],
        ['schlecht', 0],
      ]),
      question('q3', 'b', [
        ['schlecht', 0],
        ['gut', 3],
      ]),
    ],
    ranks: [
      { minPercent: 0, name: 'Neu', text: 'Am Anfang.' },
      { minPercent: 50, name: 'Fortgeschritten', text: 'Gut dabei.' },
    ],
    rules: {
      badgeThreshold: 0.8,
      tipThreshold: 0.8,
      maxTips: 2,
      allGoodTip: 'Alles gut.',
      xp: { enabled: true, perPoint: 10, streakBonus: 5, streakMax: 4 },
      streakBadge: { enabled: true, name: 'Serie', length: 2 },
    },
  };
}
