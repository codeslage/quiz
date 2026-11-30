import type { QuizContent } from '../domain/content.ts';
import { applyAnswer, initialStreakState, scoreRun, type Answers, type StreakState } from '../domain/scoring.ts';
import { el, srOnly } from './dom.ts';
import { renderResult } from './result.ts';
import { submitRun } from './submit.ts';

// Spielablauf im Browser (AK-1, AK-2, AK-24). Nichts wird gespeichert, solange der Durchgang läuft; Texte
// gelangen nur als Text ins DOM (AK-22).
type Question = QuizContent['questions'][number];

interface Game {
  quiz: QuizContent;
  versionId: string;
  playCode: string | undefined;
  root: HTMLElement;
  index: number;
  answers: Answers;
  streak: StreakState;
}

function hud(game: Game) {
  const { index, quiz, streak } = game;
  const total = quiz.questions.length;
  const percent = Math.round((index / total) * 100);
  const bar = el('i');
  bar.style.width = `${percent}%`;
  const progress = el(
    'div',
    {
      class: 'bar',
      attrs: {
        role: 'progressbar',
        'aria-valuenow': String(percent),
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-label': 'Fortschritt',
      },
    },
    [bar],
  );
  const pills = quiz.rules.xp.enabled
    ? [
        el('span', { class: 'pill', attrs: { 'data-xp': '' } }, [`${streak.xp} XP`]),
        el('span', { class: `pill ${streak.streak >= 2 ? 'hot' : ''}`, attrs: { 'data-streak': '' } }, [
          `Serie ${streak.streak}×`,
        ]),
      ]
    : [];
  return el('div', { class: 'hud' }, [
    ...pills,
    el('div', { class: 'grow' }, [progress]),
    el('span', {}, [`${index + 1}/${total}`]),
  ]);
}

function headline(points: number, hit: boolean): string {
  if (hit) return 'Volltreffer';
  return points === 0 ? 'Daneben' : 'Teilweise richtig';
}

function markOptions(buttons: HTMLButtonElement[], question: Question, chosen: string): void {
  const top = Math.max(...question.answers.map((a) => a.points));
  question.answers.forEach((answer, n) => {
    const button = buttons[n];
    if (!button) return;
    button.disabled = true;
    if (answer.points === top) button.append(srOnly(' (beste Antwort)'));
    if (answer.points === top) button.classList.add('best');
    else if (answer.id === chosen) button.classList.add('miss');
    if (answer.id === chosen) button.append(srOnly(' (deine Antwort)'));
  });
}

function feedback(game: Game, question: Question, gain: number, points: number, hit: boolean) {
  const xpText = game.quiz.rules.xp.enabled
    ? `: +${gain} XP${game.streak.streak >= 2 ? `, Serie ${game.streak.streak}×` : ''}`
    : '';
  const tone = hit ? 'g' : points === 0 ? 'b' : '';
  return el('div', { class: `fb ${tone} pop` }, [
    el('b', {}, [`${headline(points, hit)}${xpText}`]),
    question.explanation,
  ]);
}

function answer(game: Game, question: Question, answerId: string, parts: QuestionParts): void {
  const step = applyAnswer(game.quiz, question, answerId, game.streak);
  game.answers[question.id] = answerId;
  game.streak = step.state;
  markOptions(parts.buttons, question, answerId);
  parts.feedback.replaceChildren(feedback(game, question, step.gain, step.points, step.hit));
  parts.hud.replaceWith(hud(game));
  parts.next.hidden = false;
  parts.next.focus();
}

interface QuestionParts {
  hud: HTMLElement;
  buttons: HTMLButtonElement[];
  feedback: HTMLElement;
  next: HTMLButtonElement;
}

function showQuestion(game: Game): void {
  const question = game.quiz.questions[game.index];
  if (!question) {
    void showResult(game);
    return;
  }
  const area = game.quiz.areas.find((a) => a.id === question.areaId);
  const last = game.index === game.quiz.questions.length - 1;
  const title = el('h2', { attrs: { tabindex: '-1' } }, [question.text]);
  const parts: QuestionParts = {
    hud: hud(game),
    buttons: question.answers.map((a) => el('button', { class: 'opt', attrs: { type: 'button' } }, [a.text])),
    feedback: el('div', { attrs: { 'aria-live': 'polite' } }),
    next: el('button', { class: 'btn', attrs: { type: 'button' } }, [last ? 'Auswertung ansehen' : 'Nächste Frage']),
  };
  parts.next.hidden = true;
  question.answers.forEach((a, n) =>
    parts.buttons[n]?.addEventListener('click', () => answer(game, question, a.id, parts)),
  );
  parts.next.addEventListener('click', () => {
    game.index += 1;
    showQuestion(game);
  });
  game.root.replaceChildren(
    parts.hud,
    el('div', { class: 'card' }, [
      el('div', { class: 'area' }, [area?.name ?? '']),
      title,
      el('div', {}, parts.buttons),
      parts.feedback,
    ]),
    el('div', { class: 'nav' }, [parts.next]),
  );
  title.focus();
}

// Das Ergebnis kommt vom Server, der beim Speichern selbst rechnet. Lehnt er ab, zeigt die Seite das lokal
// gerechnete Ergebnis mit dem Hinweis, dass nichts gespeichert wurde.
async function showResult(game: Game): Promise<void> {
  game.root.replaceChildren(el('p', { attrs: { role: 'status' } }, ['Auswertung wird gespeichert …']));
  const submitted = await submitRun(game.versionId, game.answers, game.playCode);
  const restart = () => start(game.root, game.quiz, game.versionId, game.playCode);
  if (submitted.saved) {
    const scope = game.playCode ? 'group' : 'public';
    renderResult(game.root, game.quiz, submitted.result, restart, { comparison: submitted.comparison, scope });
  } else {
    renderResult(game.root, game.quiz, scoreRun(game.quiz, game.answers), restart, { notice: submitted.message });
  }
}

function start(root: HTMLElement, quiz: QuizContent, versionId: string, playCode: string | undefined): void {
  showQuestion({ quiz, versionId, playCode, root, index: 0, answers: {}, streak: initialStreakState });
}

const root = document.querySelector<HTMLElement>('[data-quiz]');
const startButton = document.querySelector<HTMLButtonElement>('[data-start]');
if (root?.dataset.quiz && root.dataset.version && startButton) {
  const quiz = JSON.parse(root.dataset.quiz) as QuizContent;
  const versionId = root.dataset.version;
  const playCode = root.dataset.playCode;
  startButton.addEventListener('click', () => start(root, quiz, versionId, playCode));
}
