import { z } from 'zod';

// Inhalt eines Quiz als ein Dokument (ADR 0003). Zwei Stufen: DraftContent prüft nur die Struktur und Grenzen,
// damit halbfertige Entwürfe gespeichert werden können; PublishableContent verlangt zusätzlich alle Regeln aus
// AK-15. Unbekannte Felder werden abgelehnt, nicht entfernt (AK-21).
const MAX_ID = 64;
const MAX_SHORT = 200;
const MAX_LONG = 5000;
const MAX_ITEMS = 200;

const id = z
  .string()
  .regex(/^[a-z0-9-]+$/, 'nur Kleinbuchstaben, Ziffern und Bindestriche')
  .max(MAX_ID);
const short = z.string().max(MAX_SHORT);
const long = z.string().max(MAX_LONG);
const ratio = z.number().min(0).max(1);

const Answer = z.strictObject({ id, text: long, points: z.number().int().min(0).max(3) });
const Question = z.strictObject({
  id,
  areaId: id,
  text: long,
  explanation: long,
  answers: z.array(Answer).max(MAX_ITEMS),
});
const Area = z.strictObject({ id, name: short, badge: short, tip: long });
const Rank = z.strictObject({ minPercent: z.number().int().min(0).max(100), name: short, text: long });
const Rules = z.strictObject({
  badgeThreshold: ratio,
  tipThreshold: ratio,
  maxTips: z.number().int().min(0).max(10),
  allGoodTip: long,
  xp: z.strictObject({
    enabled: z.boolean(),
    perPoint: z.number().int().min(0).max(100),
    streakBonus: z.number().int().min(0).max(100),
    streakMax: z.number().int().min(0).max(100),
  }),
  streakBadge: z.strictObject({ enabled: z.boolean(), name: short, length: z.number().int().min(2).max(100) }),
});

export const DraftContent = z.strictObject({
  intro: long,
  disclaimer: long,
  areas: z.array(Area).max(MAX_ITEMS),
  questions: z.array(Question).max(MAX_ITEMS),
  ranks: z.array(Rank).max(MAX_ITEMS),
  rules: Rules,
});

export type QuizContent = z.infer<typeof DraftContent>;

type Issue = { path: (string | number)[]; message: string };

function emptyTexts(quiz: QuizContent): Issue[] {
  const texts: [(string | number)[], string][] = [
    [['intro'], quiz.intro],
    [['disclaimer'], quiz.disclaimer],
    [['rules', 'allGoodTip'], quiz.rules.allGoodTip],
    ...quiz.areas.flatMap((a, i) =>
      (['name', 'badge', 'tip'] as const).map((k) => [['areas', i, k], a[k]] as [(string | number)[], string]),
    ),
    ...quiz.questions.flatMap((q, i) => [
      [['questions', i, 'text'], q.text] as [(string | number)[], string],
      [['questions', i, 'explanation'], q.explanation] as [(string | number)[], string],
      ...q.answers.map((a, j) => [['questions', i, 'answers', j, 'text'], a.text] as [(string | number)[], string]),
    ]),
    ...quiz.ranks.flatMap((r, i) => [
      [['ranks', i, 'name'], r.name] as [(string | number)[], string],
      [['ranks', i, 'text'], r.text] as [(string | number)[], string],
    ]),
  ];
  if (quiz.rules.streakBadge.enabled) texts.push([['rules', 'streakBadge', 'name'], quiz.rules.streakBadge.name]);
  return texts.filter(([, text]) => text.trim() === '').map(([path]) => ({ path, message: 'darf nicht leer sein' }));
}

function duplicateIds(quiz: QuizContent): Issue[] {
  const seen = new Set<string>();
  const issues: Issue[] = [];
  const check = (value: string, path: (string | number)[]) => {
    if (seen.has(value)) issues.push({ path, message: 'ID doppelt' });
    seen.add(value);
  };
  quiz.areas.forEach((a, i) => check(a.id, ['areas', i, 'id']));
  quiz.questions.forEach((q, i) => {
    check(q.id, ['questions', i, 'id']);
    q.answers.forEach((a, j) => check(a.id, ['questions', i, 'answers', j, 'id']));
  });
  return issues;
}

function questionRules(quiz: QuizContent): Issue[] {
  const areaIds = new Set(quiz.areas.map((a) => a.id));
  return quiz.questions.flatMap((q, i) => {
    const issues: Issue[] = [];
    if (!areaIds.has(q.areaId)) issues.push({ path: ['questions', i, 'areaId'], message: 'unbekannter Bereich' });
    if (q.answers.length < 2) issues.push({ path: ['questions', i, 'answers'], message: 'mindestens zwei Antworten' });
    else if (!q.answers.some((a) => a.points >= 1)) {
      issues.push({ path: ['questions', i, 'answers'], message: 'mindestens eine Antwort mit Punkten ≥ 1' });
    }
    return issues;
  });
}

function structureRules(quiz: QuizContent): Issue[] {
  const issues: Issue[] = [];
  if (quiz.areas.length === 0) issues.push({ path: ['areas'], message: 'mindestens ein Bereich' });
  if (quiz.questions.length === 0) issues.push({ path: ['questions'], message: 'mindestens eine Frage' });
  const usedAreas = new Set(quiz.questions.map((q) => q.areaId));
  if (quiz.questions.length > 0) {
    quiz.areas.forEach((a, i) => {
      if (!usedAreas.has(a.id)) issues.push({ path: ['areas', i], message: 'Bereich ohne Frage' });
    });
  }
  if (!quiz.ranks.some((r) => r.minPercent === 0))
    issues.push({ path: ['ranks'], message: 'ein Rang muss bei 0 % beginnen' });
  const thresholds = new Set<number>();
  quiz.ranks.forEach((r, i) => {
    if (thresholds.has(r.minPercent)) issues.push({ path: ['ranks', i, 'minPercent'], message: 'Schwelle doppelt' });
    thresholds.add(r.minPercent);
  });
  return issues;
}

export const PublishableContent = DraftContent.superRefine((quiz, ctx) => {
  for (const issue of [...structureRules(quiz), ...questionRules(quiz), ...emptyTexts(quiz), ...duplicateIds(quiz)]) {
    ctx.addIssue({ code: 'custom', ...issue });
  }
});
