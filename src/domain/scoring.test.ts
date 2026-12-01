import { describe, expect, it } from 'vitest';
import { applyAnswer, initialStreakState, scoreRun } from './scoring.ts';
import { sampleQuiz } from './test-quiz.ts';

// AK-3 (Rang, Prozent, Bereiche, Abzeichen, Tipps nach den Regeln des Quiz) und AK-28 (XP und Serien abschaltbar).
describe('scoreRun: perfekter Durchgang', () => {
  it('wertet einen perfekten Durchgang aus', () => {
    const result = scoreRun(sampleQuiz(), { q1: 'q1-1', q2: 'q2-1', q3: 'q3-2' });
    expect(result).toEqual({
      percent: 100,
      areas: [
        { id: 'a', name: 'Bereich A', percent: 100 },
        { id: 'b', name: 'Bereich B', percent: 100 },
      ],
      rank: { name: 'Fortgeschritten', text: 'Gut dabei.' },
      xp: 105,
      longestStreak: 3,
      badges: [
        { name: 'A-Abzeichen', earned: true, hint: 'Bereich A ab 80 %' },
        { name: 'B-Abzeichen', earned: true, hint: 'Bereich B ab 80 %' },
        { name: 'Serie', earned: true, hint: '2 Volltreffer in Folge' },
      ],
      tips: [{ area: null, text: 'Alles gut.' }],
    });
  });
});

describe('scoreRun: Tipps, Abschalten, Fehler', () => {
  it('gibt Tipps für die schwächsten Bereiche unter der Schwelle, schwächster zuerst', () => {
    const result = scoreRun(sampleQuiz(), { q1: 'q1-2', q2: 'q2-1', q3: 'q3-1' });
    expect(result.percent).toBe(44);
    expect(result.areas.map((a) => a.percent)).toEqual([67, 0]);
    expect(result.rank.name).toBe('Neu');
    expect(result.xp).toBe(40);
    expect(result.longestStreak).toBe(1);
    expect(result.badges.every((b) => !b.earned)).toBe(true);
    expect(result.tips).toEqual([
      { area: 'Bereich B', text: 'Übe B.' },
      { area: 'Bereich A', text: 'Übe A.' },
    ]);
  });

  it('begrenzt die Zahl der Tipps', () => {
    const quiz = sampleQuiz();
    quiz.rules.maxTips = 1;
    expect(scoreRun(quiz, { q1: 'q1-3', q2: 'q2-2', q3: 'q3-1' }).tips).toHaveLength(1);
  });

  it('lässt XP und Serien weg, wenn das Quiz sie abschaltet', () => {
    const quiz = sampleQuiz();
    quiz.rules.xp.enabled = false;
    quiz.rules.streakBadge.enabled = false;
    const result = scoreRun(quiz, { q1: 'q1-1', q2: 'q2-1', q3: 'q3-2' });
    expect(result.xp).toBeNull();
    expect(result.longestStreak).toBeNull();
    expect(result.badges.map((b) => b.name)).toEqual(['A-Abzeichen', 'B-Abzeichen']);
  });

  it('deckelt den Serienbonus', () => {
    const quiz = sampleQuiz();
    quiz.rules.xp.streakMax = 1;
    expect(scoreRun(quiz, { q1: 'q1-1', q2: 'q2-1', q3: 'q3-2' }).xp).toBe(30 + 35 + 35);
  });

  it('lehnt fehlende oder unbekannte Antworten ab', () => {
    expect(() => scoreRun(sampleQuiz(), { q1: 'q1-1', q2: 'q2-1' })).toThrow(/q3/);
    expect(() => scoreRun(sampleQuiz(), { q1: 'q1-1', q2: 'q2-1', q3: 'q1-1' })).toThrow(/q3/);
  });
});

// AK-2: Rückmeldung nach jeder Antwort (Punkte, XP-Gewinn, Serie) für die Spielseite.
describe('applyAnswer', () => {
  it('zählt Volltreffer als Serie mit Bonus und setzt sie bei einem Fehlgriff zurück', () => {
    const quiz = sampleQuiz();
    const [q1, q2, q3] = quiz.questions;
    const first = applyAnswer(quiz, q1!, 'q1-1', initialStreakState);
    const second = applyAnswer(quiz, q2!, 'q2-1', first.state);
    const third = applyAnswer(quiz, q3!, 'q3-1', second.state);
    expect([first.gain, second.gain, third.gain]).toEqual([30, 35, 0]);
    expect([first.hit, second.hit, third.hit]).toEqual([true, true, false]);
    expect(third.state).toEqual({ xp: 65, streak: 0, longest: 2 });
  });
});
