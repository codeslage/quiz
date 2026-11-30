import { describe, expect, it } from 'vitest';
import { DraftContent, PublishableContent } from './content.ts';
import { sampleQuiz } from './test-quiz.ts';

// AK-15 (Veröffentlichen nur vollständig und gültig) und AK-21 (Ungültiges wird abgelehnt, nicht repariert).
function publishIssues(change: (quiz: ReturnType<typeof sampleQuiz>) => void): string[] {
  const quiz = sampleQuiz();
  change(quiz);
  const result = PublishableContent.safeParse(quiz);
  return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
}

describe('PublishableContent', () => {
  it('nimmt ein vollständiges Quiz an', () => {
    expect(publishIssues(() => undefined)).toEqual([]);
  });

  it('verlangt mindestens zwei Antworten je Frage', () => {
    expect(publishIssues((q) => q.questions[1]!.answers.splice(1))).toEqual([
      'questions.1.answers: mindestens zwei Antworten',
    ]);
  });

  it('verlangt je Frage eine Antwort mit mindestens 1 Punkt', () => {
    expect(publishIssues((q) => q.questions[2]!.answers.forEach((a) => (a.points = 0)))).toEqual([
      'questions.2.answers: mindestens eine Antwort mit Punkten ≥ 1',
    ]);
  });

  it('lehnt Punkte außerhalb von 0 bis 3 ab', () => {
    expect(publishIssues((q) => (q.questions[0]!.answers[0]!.points = 4))).toHaveLength(1);
  });

  it('verlangt je Bereich mindestens eine Frage', () => {
    expect(publishIssues((q) => (q.questions[2]!.areaId = 'a'))).toEqual(['areas.1: Bereich ohne Frage']);
  });

  it('verlangt einen Rang ab 0 %', () => {
    expect(publishIssues((q) => (q.ranks[0]!.minPercent = 10))).toEqual(['ranks: ein Rang muss bei 0 % beginnen']);
  });

  it('lehnt doppelte Rang-Schwellen ab', () => {
    expect(publishIssues((q) => (q.ranks[1]!.minPercent = 0))).toEqual(['ranks.1.minPercent: Schwelle doppelt']);
  });

  it('lehnt Fragen mit unbekanntem Bereich ab', () => {
    expect(publishIssues((q) => (q.questions[0]!.areaId = 'x'))).toContain('questions.0.areaId: unbekannter Bereich');
  });

  it('lehnt doppelte IDs ab', () => {
    expect(publishIssues((q) => (q.questions[1]!.id = 'q1'))).toEqual(['questions.1.id: ID doppelt']);
    expect(publishIssues((q) => (q.questions[0]!.answers[1]!.id = 'q1-1'))).toEqual([
      'questions.0.answers.1.id: ID doppelt',
    ]);
  });

  it('lehnt leere Texte ab', () => {
    expect(publishIssues((q) => (q.questions[0]!.text = '  '))).toEqual(['questions.0.text: darf nicht leer sein']);
  });

  it('verlangt mindestens einen Bereich und eine Frage', () => {
    expect(
      publishIssues((q) => {
        q.areas = [];
        q.questions = [];
      }),
    ).toEqual(['areas: mindestens ein Bereich', 'questions: mindestens eine Frage']);
  });
});

describe('DraftContent', () => {
  it('nimmt einen unvollständigen Entwurf an', () => {
    const draft = { ...sampleQuiz(), questions: [], ranks: [], intro: '' };
    expect(DraftContent.safeParse(draft).success).toBe(true);
  });

  it('lehnt eine falsche Struktur ab, statt sie zu reparieren', () => {
    expect(DraftContent.safeParse({ ...sampleQuiz(), areas: 'keine Liste' }).success).toBe(false);
    expect(DraftContent.safeParse({ ...sampleQuiz(), extra: true }).success).toBe(false);
  });

  it('begrenzt die Länge von Texten', () => {
    const quiz = sampleQuiz();
    quiz.intro = 'x'.repeat(5001);
    expect(DraftContent.safeParse(quiz).success).toBe(false);
  });
});
