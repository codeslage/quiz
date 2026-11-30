import type { QuizContent } from './content.ts';

// Auswertung eines Durchgangs nach den Regeln des Quiz (Plan 01, „Rechnen an einer Stelle“). Rein, ohne I/O:
// der Browser zeigt damit an, der Server rechnet beim Speichern selbst noch einmal. Rundungen wie in der
// gelieferten KI-Kompetenz-Quest (AK-4).
export type Answers = Record<string, string>;

export interface RunResult {
  percent: number;
  areas: { id: string; name: string; percent: number }[];
  rank: { name: string; text: string };
  xp: number | null;
  longestStreak: number | null;
  badges: { name: string; earned: boolean; hint: string }[];
  tips: { area: string | null; text: string }[];
}

type Question = QuizContent['questions'][number];

function chosenPoints(question: Question, answers: Answers): number {
  const answer = question.answers.find((a) => a.id === answers[question.id]);
  if (!answer) throw new Error(`keine gültige Antwort für Frage ${question.id}`);
  return answer.points;
}

const topPoints = (question: Question) => Math.max(...question.answers.map((a) => a.points));

function streaks(quiz: QuizContent, points: number[]): { xp: number; longest: number } {
  const { perPoint, streakBonus, streakMax } = quiz.rules.xp;
  let streak = 0;
  let longest = 0;
  let xp = 0;
  quiz.questions.forEach((question, i) => {
    const p = points[i] ?? 0;
    const hit = p === topPoints(question);
    streak = hit ? streak + 1 : 0;
    longest = Math.max(longest, streak);
    xp += p * perPoint + (hit ? Math.min(streak - 1, streakMax) * streakBonus : 0);
  });
  return { xp, longest };
}

function areaRatios(quiz: QuizContent, points: number[]) {
  return quiz.areas.map((area) => {
    const indexes = quiz.questions.flatMap((q, i) => (q.areaId === area.id ? [i] : []));
    const sum = indexes.reduce((s, i) => s + (points[i] ?? 0), 0);
    const max = indexes.reduce((s, i) => s + topPoints(quiz.questions[i]!), 0);
    return { area, sum, max, ratio: max === 0 ? 0 : sum / max };
  });
}

function rankFor(quiz: QuizContent, percent: number) {
  const reached = quiz.ranks.filter((r) => percent >= r.minPercent).sort((a, b) => b.minPercent - a.minPercent);
  const rank = reached[0];
  if (!rank) throw new Error('kein Rang ab 0 %');
  return { name: rank.name, text: rank.text };
}

export function scoreRun(quiz: QuizContent, answers: Answers): RunResult {
  const points = quiz.questions.map((q) => chosenPoints(q, answers));
  const ratios = areaRatios(quiz, points);
  const totalMax = ratios.reduce((s, r) => s + r.max, 0);
  const percent = totalMax === 0 ? 0 : Math.round((ratios.reduce((s, r) => s + r.sum, 0) / totalMax) * 100);
  const { xp, longest } = streaks(quiz, points);
  const { rules } = quiz;

  const badges = ratios.map(({ area, ratio }) => ({
    name: area.badge,
    earned: ratio >= rules.badgeThreshold,
    hint: `${area.name} ab ${Math.round(rules.badgeThreshold * 100)} %`,
  }));
  if (rules.streakBadge.enabled) {
    badges.push({
      name: rules.streakBadge.name,
      earned: longest >= rules.streakBadge.length,
      hint: `${rules.streakBadge.length} Volltreffer in Folge`,
    });
  }

  const weak = [...ratios].sort((a, b) => a.ratio - b.ratio).filter((r) => r.ratio < rules.tipThreshold);
  const tips = weak.length
    ? weak.slice(0, rules.maxTips).map(({ area }) => ({ area: area.name, text: area.tip }))
    : [{ area: null, text: rules.allGoodTip }];

  return {
    percent,
    areas: ratios.map(({ area, ratio }) => ({ id: area.id, name: area.name, percent: Math.round(ratio * 100) })),
    rank: rankFor(quiz, percent),
    xp: rules.xp.enabled ? xp : null,
    longestStreak: rules.xp.enabled ? longest : null,
    badges,
    tips,
  };
}
