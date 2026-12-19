import { answerChoice } from './answer-choice.ts';
import { invitation } from './invitation.ts';
import { renderCard } from './card.ts';
import type { HeroCard } from '../../domain/heroes/card.ts';
import { roles } from '../../domain/heroes/ruleset.ts';
import { el } from '../dom.ts';
import { StepResponse } from '../../domain/heroes/step-response.ts';
import type { StepRequest } from '../../domain/heroes/requests.ts';
import { decodeGame, saveButton } from './saved-game.ts';

type Answer = StepRequest['answers'][number];
type TaskStep = Extract<StepResponse, { kind: 'task' }>;
type View = {
  code: string;
  stage: { tag: HTMLElement; title: HTMLElement; intro: HTMLElement };
  panel: HTMLElement;
};
type Game = View & StepRequest;
type StepResult = { ok: true; body: StepResponse } | { ok: false; message: string; status?: number };

const FALLBACK = 'Der nächste Schritt konnte nicht geladen werden.';
const INVALID_GAME = 'Der gespeicherte Stand ist nicht mehr gültig. Du beginnst neu.';

async function requestStep(game: Game, answers: Answer[], firstPlay = game.firstPlay): Promise<StepResult> {
  try {
    const response = await fetch('/api/heroes/step', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: game.code, rotation: game.rotation, firstPlay, answers }),
    });
    const body: unknown = await response.json().catch((error: unknown) => {
      if (error instanceof SyntaxError) return undefined;
      throw error;
    });
    if (response.ok) {
      const parsed = StepResponse.safeParse(body);
      return parsed.success ? { ok: true, body: parsed.data } : { ok: false, message: FALLBACK };
    }
    const error = body && typeof body === 'object' && 'error' in body ? body.error : undefined;
    return {
      ok: false,
      status: response.status,
      message: typeof error === 'string' ? error : `${FALLBACK} (Fehler ${response.status})`,
    };
  } catch (error) {
    console.error('heroes step failed', error);
    return { ok: false, message: `${FALLBACK} Keine Verbindung zum Server.` };
  }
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

function showTask(game: Game, { mission, task }: TaskStep, restored?: StepResponse): void {
  showMission(game, mission);
  const number = game.answers.length + (restored ? 0 : 1);
  const progress = el('p', { class: 'hp-mut', attrs: { 'data-progress': '', id: 'hp-progress' } }, [
    `Frage ${number} · Mission ${mission.number} von 3`,
  ]);
  const heading = el('h2', { attrs: { tabindex: '-1', id: 'hp-question', 'aria-describedby': 'hp-progress' } }, [
    task.text,
  ]);
  const status = el('div', { class: 'hp-status' });
  const { group, confirm } = answerChoice(
    task.options,
    'hp-question',
    (option) => {
      void answer(game, { taskId: task.id, optionId: option.id }, status);
    },
    restored ? game.answers.at(-1)?.optionId : undefined,
  );
  const card = el('div', { class: 'hp-task hp-in', attrs: { 'data-task': '' } }, [progress, heading, group, status]);
  game.panel.replaceChildren(card);
  if (restored) {
    showFeedback(game, restored, status);
    return;
  }
  status.append(el('div', { class: 'hp-nav' }, [confirm]), saveButton(game));
  focusHeading(heading);
}

const isRejection = (status?: number) => status !== undefined && status >= 400 && status < 500;

async function answer(game: Game, choice: Answer, status: HTMLElement, retryOnly = false): Promise<void> {
  const answers = [...game.answers, choice];
  game.panel.setAttribute('aria-busy', 'true');
  const result = await requestStep(game, answers, game.firstPlay && !retryOnly);
  game.panel.removeAttribute('aria-busy');
  if (!result.ok) {
    // Vor den drei Discovery-Antworten und der Gegenprobe pro Rolle ist kein Abschluss möglich.
    // Bei unklarem Ausgang nur diesen Schritt ohne Wertung wiederholen. Folgeschritte bleiben Erstspiel.
    const rejected = isRejection(result.status);
    const possibleFinish = retryOnly || (!rejected && answers.length >= roles.length * 4);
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
    status.replaceChildren(
      el('p', { class: 'hp-error', attrs: { role: 'alert' } }, [message]),
      retry,
      saveButton(game),
    );
    retry.focus();
    return;
  }
  game.answers = answers;
  if (result.body.feedback) showFeedback(game, result.body, status);
  else showStep(game, result.body);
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
  status.replaceChildren(box, el('div', { class: 'hp-nav' }, [next]), saveButton({ ...game, feedback: true }));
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

function resumeError(result: Extract<StepResult, { ok: false }>) {
  return result.status === 400 || result.status === 409 ? INVALID_GAME : result.message;
}

async function start(game: Game, mode: 'new' | 'task' | 'feedback' = 'new'): Promise<void> {
  const buttons = [...game.panel.querySelectorAll<HTMLButtonElement>('[data-first-play]')];
  for (const button of buttons) button.disabled = true;
  const result = await requestStep(game, mode === 'feedback' ? game.answers.slice(0, -1) : game.answers);
  if (!result.ok) startError(game.panel, mode === 'new' ? result.message : resumeError(result));
  else if (result.body.kind !== 'task') startError(game.panel, INVALID_GAME);
  else if (mode === 'feedback') await restoreFeedback(game, result.body);
  else showTask(game, result.body);
  for (const button of buttons) button.disabled = false;
}

// Die bestätigte Wahl nochmals nachrechnen, ohne einen möglichen Abschluss erneut als Erstspiel zu zählen.
async function restoreFeedback(game: Game, task: TaskStep): Promise<void> {
  const result = await requestStep(game, game.answers, false);
  if (!result.ok) startError(game.panel, resumeError(result));
  else if (!result.body.feedback) startError(game.panel, INVALID_GAME);
  else showTask(game, task, result.body);
}

function initialize(view: View): void {
  for (const button of view.panel.querySelectorAll<HTMLButtonElement>('[data-first-play]')) {
    button.addEventListener('click', () => {
      void start({ ...view, rotation: randomRotation(), firstPlay: button.dataset.firstPlay === 'true', answers: [] });
    });
  }
  if (!location.hash.startsWith('#s=')) return;
  const saved = decodeGame(location.hash.slice(3));
  history.replaceState(null, '', location.pathname + location.search);
  if (!saved) {
    startError(view.panel, INVALID_GAME);
    return;
  }
  const { feedback, ...state } = saved;
  void start({ ...view, ...state }, feedback ? 'feedback' : 'task');
}

const root = document.querySelector<HTMLElement>('[data-heroes-play]');
const panel = root?.querySelector<HTMLElement>('[data-panel]');
const tag = root?.querySelector<HTMLElement>('[data-tag]');
const title = root?.querySelector<HTMLElement>('[data-title]');
const intro = root?.querySelector<HTMLElement>('[data-intro]');
if (root?.dataset.heroesPlay && panel && tag && title && intro) {
  initialize({ code: root.dataset.heroesPlay, stage: { tag, title, intro }, panel });
}
