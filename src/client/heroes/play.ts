import { answerChoice } from './answer-choice.ts';
import { invitation } from './invitation.ts';
import { renderCard } from './card.ts';
import type { HeroCard } from '../../domain/heroes/card.ts';
import { roles } from '../../domain/heroes/ruleset.ts';
import { el } from '../dom.ts';
import { StepResponse } from '../../domain/heroes/step-response.ts';
import type { StepRequest } from '../../domain/heroes/requests.ts';
import { postGame, type RequestError } from './post-game.ts';
import { resumeControl, saveButton, type ResumedGame } from './game-code.ts';

type Answer = StepRequest['answers'][number];
type TaskStep = Extract<StepResponse, { kind: 'task' }>;
type View = {
  code: string;
  stage: { tag: HTMLElement; title: HTMLElement; intro: HTMLElement };
  panel: HTMLElement;
};
type Game = View & StepRequest;

const INVALID_GAME = 'Spielcode nicht gefunden oder abgelaufen.';

function requestStep(game: Game, answers: Answer[], firstPlay = game.firstPlay) {
  const { code, rotation, saveCode } = game;
  return postGame(
    'step',
    { code, rotation, firstPlay, answers, saveCode },
    StepResponse,
    'Der nächste Schritt konnte nicht geladen werden.',
  );
}

// Die Mission steht oben in der Bühne; sie wechselt nur, wenn eine neue Mission beginnt.
function showMission(game: Game, mission: TaskStep['mission']): void {
  const tag = `Mission ${String(mission.number).padStart(2, '0')}`;
  if (game.stage.tag.textContent === tag) return;
  game.stage.tag.textContent = tag;
  game.stage.title.textContent = mission.title;
  game.stage.intro.textContent = mission.intro;
}

function focusHeading(heading: HTMLElement): void {
  heading.focus();
  heading.scrollIntoView({ block: 'nearest' });
}

function showTask(game: Game, { mission, task }: TaskStep): void {
  showMission(game, mission);
  const number = game.answers.length + 1;
  const progress = el('p', { class: 'hp-mut', attrs: { 'data-progress': '', id: 'hp-progress' } }, [
    `Frage ${number} · Mission ${mission.number} von 3`,
  ]);
  const heading = el('h2', { attrs: { tabindex: '-1', id: 'hp-question', 'aria-describedby': 'hp-progress' } }, [
    task.text,
  ]);
  const status = el('div', { class: 'hp-status' });
  const { group, confirm } = answerChoice(task.options, 'hp-question', (option) => {
    void answer(game, { taskId: task.id, optionId: option.id }, status);
  });
  const card = el('div', { class: 'hp-task hp-in', attrs: { 'data-task': '' } }, [progress, heading, group, status]);
  game.panel.replaceChildren(card);
  status.append(el('div', { class: 'hp-nav' }, [confirm]), saveButton(game));
  focusHeading(heading);
}

async function answer(game: Game, choice: Answer, status: HTMLElement, retryOnly = false): Promise<void> {
  const answers = [...game.answers, choice];
  for (const button of status.querySelectorAll('button')) button.disabled = true;
  game.panel.setAttribute('aria-busy', 'true');
  const result = await requestStep(game, answers, game.firstPlay && !retryOnly);
  game.panel.removeAttribute('aria-busy');
  if (!result.ok) return showAnswerError(game, choice, status, result, retryOnly);
  game.answers = answers;
  if (result.body.feedback) showFeedback(game, result.body, status);
  else showStep(game, result.body);
}

// Bei unklarem Ausgang nur diesen Schritt ohne Wertung wiederholen. Folgeschritte bleiben Erstspiel.
function showAnswerError(game: Game, choice: Answer, status: HTMLElement, result: RequestError, retryOnly: boolean) {
  // Vor den drei Discovery-Antworten und der Gegenprobe pro Rolle ist kein Abschluss möglich.
  const rejected = result.status !== undefined && result.status >= 400 && result.status < 500;
  const possibleFinish = retryOnly || (!rejected && game.answers.length + 1 >= roles.length * 4);
  const message =
    possibleFinish && !rejected
      ? 'Wir konnten den Abschluss nicht bestätigen. Du kannst dein Ergebnis ohne erneute Wertung abrufen.'
      : result.message;
  const retry = el('button', { class: 'hp-btn hp-ghost', attrs: { type: 'button' } }, [
    possibleFinish ? 'Ergebnis ohne erneute Wertung abrufen' : 'Erneut versuchen',
  ]);
  retry.addEventListener(
    'click',
    () => {
      retry.disabled = true;
      void answer(game, choice, status, possibleFinish);
    },
    { once: true },
  );
  status.replaceChildren(el('p', { class: 'hp-error', attrs: { role: 'alert' } }, [message]), retry);
  if (!possibleFinish) status.append(saveButton(game));
  retry.focus();
}

// Lern-Rückmeldung nach einem Praxisfall (AK-8): bessere Vorgehensweise und Grund, ohne Rollenbezug.
function showFeedback(game: Game, body: StepResponse, status: HTMLElement): void {
  const feedback = body.feedback!;
  const titles = { best: 'Richtig!', good: 'Fast', other: 'Bessere Vorgehensweise' };
  const prefix = feedback.verdict === 'best' ? 'So geht’s: ' : 'Bessere Vorgehensweise: ';
  const next = el('button', { class: 'hp-btn', attrs: { type: 'button' } }, ['Weiter']);
  next.addEventListener('click', () => showStep(game, body));
  // Fokus auf den Anfang der Rückmeldung statt auf „Weiter“ (Review Sol): Screenreader lesen sie so sicher vor, und
  // ein gehaltenes Enter vom Bestätigen kann „Weiter“ nicht auslösen und die Rückmeldung überspringen.
  const box = el('div', { class: 'hp-feedback hp-in', attrs: { 'data-feedback': '', tabindex: '-1' } }, [
    el('h3', {}, [titles[feedback.verdict]]),
    el('p', {}, [el('b', {}, [prefix]), feedback.better]),
    el('p', {}, [el('b', {}, ['Warum: ']), feedback.reason]),
  ]);
  const nav = el('div', { class: 'hp-nav' }, [next]);
  // Kommt mit der Rückmeldung schon die Card, ist der Abschluss gebucht; ein gespeicherter Stand könnte ihn beim
  // Fortsetzen als Erstspiel ein zweites Mal buchen (Review PR-11, AK-24).
  if (body.kind === 'task') status.replaceChildren(box, nav, saveButton(game));
  else status.replaceChildren(box, nav);
  box.focus();
}

function showStep(game: Game, body: StepResponse): void {
  if (body.kind === 'task') showTask(game, body);
  else showCard(game, body.card);
}

function showCard(game: Game, card: HeroCard): void {
  game.stage.tag.textContent = 'AI Heroes';
  game.stage.title.textContent = 'Dein Profil';
  game.stage.intro.textContent = 'Du entscheidest, was du als Nächstes ausprobieren möchtest.';
  const { section, heading } = renderCard(card);
  const finish = el('button', { class: 'hp-btn', attrs: { type: 'button' } }, ['Fertig']);
  finish.addEventListener('click', () => {
    const thanks = el('h2', { attrs: { tabindex: '-1' } }, ['Danke fürs Mitspielen!']);
    const done = el('section', { class: 'hp-box', attrs: { 'data-done': '' } }, [
      thanks,
      el('p', {}, ['Du kannst diese Seite jetzt schließen.']),
    ]);
    game.panel.replaceChildren(section, done);
    focusHeading(thanks);
  });
  game.panel.replaceChildren(section, invitation(card, game.code), finish);
  focusHeading(heading);
}

// Rotation 0–7 zufällig je Spiel (AK-3); 256 ist durch 8 teilbar, also gleich verteilt.
const randomRotation = () => crypto.getRandomValues(new Uint8Array(1))[0]! % roles.length;

function startError(panel: HTMLElement, message: string): void {
  panel.querySelector('[data-start-error]')?.remove();
  panel.prepend(el('p', { class: 'hp-error', attrs: { role: 'alert', 'data-start-error': '' } }, [message]));
}

function showResume(view: View) {
  const { tag, title, intro } = view.stage;
  const story = title.parentElement!;
  const privacy = view.panel.querySelector<HTMLElement>('[data-privacy]')!;
  const heading = el('h1', { attrs: { tabindex: '-1' } }, ['Du setzt ein gespeichertes Spiel fort.']);
  story.replaceChildren(heading);
  privacy.hidden = true;
  focusHeading(heading);
  return () => {
    story.replaceChildren(tag, title, intro);
    privacy.hidden = false;
  };
}

function initialize(view: View): void {
  let saved: ResumedGame | undefined;
  let restore: (() => void) | undefined;
  const resume = resumeControl(view, (progress) => {
    saved = progress;
    resume.hidden = true;
    view.panel.querySelector('[data-start-error]')?.remove();
    restore = showResume(view);
  });
  view.panel.append(resume);
  const buttons = view.panel.querySelectorAll<HTMLButtonElement>('[data-first-play]');
  for (const button of buttons) {
    button.addEventListener('click', async () => {
      view.panel.inert = true;
      const progress = saved ?? { rotation: randomRotation(), answers: [] };
      const game = { ...view, ...progress, firstPlay: button.dataset.firstPlay === 'true' };
      const result = await requestStep(game, game.answers);
      view.panel.inert = false;
      if (!result.ok && (!saved || (result.status !== 400 && result.status !== 409))) {
        startError(view.panel, result.message);
        return;
      }
      restore?.();
      if (result.ok && result.body.kind === 'task') {
        showTask(game, result.body);
        return;
      }
      saved = undefined;
      restore = undefined;
      resume.hidden = false;
      startError(view.panel, INVALID_GAME);
    });
  }
}

const root = document.querySelector<HTMLElement>('[data-heroes-play]');
const panel = root?.querySelector<HTMLElement>('[data-panel]');
const tag = root?.querySelector<HTMLElement>('[data-tag]');
const title = root?.querySelector<HTMLElement>('[data-title]');
const intro = root?.querySelector<HTMLElement>('[data-intro]');
if (root?.dataset.heroesPlay && panel && tag && title && intro) {
  initialize({ code: root.dataset.heroesPlay, stage: { tag, title, intro }, panel });
}
