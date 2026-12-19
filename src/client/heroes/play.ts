import { invitation } from './invitation.ts';
import { renderCard } from './card.ts';
import type { HeroCard } from '../../domain/heroes/card.ts';
import { roles } from '../../domain/heroes/ruleset.ts';
import { el, srOnly } from '../dom.ts';

// Spielablauf im Browser (Plan 02, Schritt 3; ADR 0006). Der Browser zeigt nur an: Bei jedem Schritt schickt er
// alle bisherigen Antworten, der Server rechnet nach und liefert die nächste Aufgabe oder die Hero Card. Es gibt
// keine Punkte, keinen Fortschritt und keine Zeit (AK-2); Texte kommen nur als Text ins DOM (AK-32).
type Answer = { taskId: string; optionId: string };
type Feedback = { better: string; reason: string };
type Mission = { title: string; intro: string };
type Task = { id: string; text: string; options: { id: string; text: string }[] };
type StepBody =
  | { kind: 'task'; mission: Mission; task: Task; feedback?: Feedback }
  | { kind: 'card'; card: HeroCard; feedback?: Feedback };

interface Game {
  code: string;
  rotation: number;
  firstPlay: boolean;
  answers: Answer[];
  missions: string[];
  stage: { tag: HTMLElement; title: HTMLElement; intro: HTMLElement };
  panel: HTMLElement;
}

type StepResult = { ok: true; body: StepBody } | { ok: false; message: string; rejected?: boolean };

const FALLBACK = 'Der nächste Schritt konnte nicht geladen werden.';
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hasText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const hasIdAndText = (value: unknown) => isRecord(value) && hasText(value.id) && hasText(value.text);

function isInterest(value: unknown): value is Record<string, unknown> {
  return (
    isRecord(value) &&
    roles.some((role) => role === value.role) &&
    hasText(value.interest) &&
    ['eher nicht', 'eher weniger', 'gern', 'sehr gern'].includes(value.interest)
  );
}

function isCard(card: unknown): card is HeroCard {
  if (
    !isRecord(card) ||
    !hasText(card.contentVersion) ||
    !hasText(card.rulesetVersion) ||
    card.notice !== 'Orientierung, keine Beurteilung' ||
    !isRecord(card.profile)
  )
    return false;
  return isProfile(card.profile);
}

function isProfile(profile: Record<string, unknown>): boolean {
  if (profile.kind === 'open') {
    return (
      Array.isArray(profile.interests) &&
      profile.interests.length === roles.length &&
      profile.interests.every((entry: unknown) => isInterest(entry) && hasText(entry.offer))
    );
  }
  return (
    profile.kind === 'roles' &&
    Array.isArray(profile.roles) &&
    profile.roles.length > 0 &&
    profile.roles.every(
      (entry: unknown) =>
        isInterest(entry) &&
        hasText(entry.nextStep) &&
        hasText(entry.offer) &&
        (entry.competence === 'bestätigt' || entry.competence === 'im Aufbau') &&
        hasText(entry.experience) &&
        ['noch nie', 'ein- oder zweimal', 'ab und zu', 'regelmäßig'].includes(entry.experience),
    )
  );
}

const isFeedback = (value: unknown) => isRecord(value) && hasText(value.better) && hasText(value.reason);

function isStepBody(body: unknown): body is StepBody {
  if (!isRecord(body)) return false;
  const { feedback, mission, task } = body;
  if (feedback !== undefined && !isFeedback(feedback)) return false;
  if (body.kind === 'card') return isCard(body.card);
  return body.kind === 'task' && isRecord(mission) && hasText(mission.title) && hasText(mission.intro) && isTask(task);
}

function isTask(task: unknown): task is Task {
  return (
    isRecord(task) &&
    hasIdAndText(task) &&
    Array.isArray(task.options) &&
    task.options.length >= 2 &&
    task.options.every(hasIdAndText)
  );
}

async function requestStep(game: Game, answers: Answer[], firstPlay = game.firstPlay): Promise<StepResult> {
  try {
    const response = await fetch('/api/heroes/step', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: game.code, rotation: game.rotation, firstPlay, answers }),
    });
    const body: unknown = await response.json().catch(() => ({}));
    if (response.ok) return isStepBody(body) ? { ok: true, body } : { ok: false, message: FALLBACK };
    const error = isRecord(body) ? body.error : undefined;
    return {
      ok: false,
      rejected: response.status >= 400 && response.status < 500,
      message: typeof error === 'string' ? error : `${FALLBACK} (Fehler ${response.status})`,
    };
  } catch (error) {
    console.error('heroes step failed', error);
    return { ok: false, message: `${FALLBACK} Keine Verbindung zum Server.` };
  }
}

// Die Mission steht oben in der Bühne; sie wechselt nur, wenn eine neue Mission beginnt.
function showMission(game: Game, mission: Mission): void {
  if (game.missions.at(-1) === mission.title) return;
  game.missions.push(mission.title);
  game.stage.tag.textContent = `Mission ${String(game.missions.length).padStart(2, '0')}`;
  game.stage.title.textContent = mission.title;
  game.stage.intro.textContent = mission.intro;
}

function focusHeading(heading: HTMLElement): void {
  heading.focus();
  heading.scrollIntoView({ block: 'nearest' });
}

function showTask(game: Game, mission: Mission, task: Task): void {
  showMission(game, mission);
  const heading = el('h2', { attrs: { tabindex: '-1' } }, [task.text]);
  const buttons = task.options.map((option, n) =>
    el('button', { class: 'hp-opt', attrs: { type: 'button' } }, [
      el('span', { class: 'hp-key', attrs: { 'aria-hidden': 'true' } }, [String.fromCharCode(65 + n)]),
      el('span', {}, [option.text]),
    ]),
  );
  const status = el('div', { class: 'hp-status' });
  const card = el('div', { class: 'hp-task hp-in', attrs: { 'data-task': '' } }, [heading, ...buttons, status]);
  task.options.forEach((option, n) =>
    buttons[n]?.addEventListener('click', () => {
      for (const button of buttons) button.disabled = true;
      buttons[n]?.classList.add('hp-chosen');
      buttons[n]?.append(srOnly(' (deine Wahl)'));
      void answer(game, { taskId: task.id, optionId: option.id }, status);
    }),
  );
  game.panel.replaceChildren(card);
  focusHeading(heading);
}

async function answer(game: Game, choice: Answer, status: HTMLElement, retryOnly = false): Promise<void> {
  const answers = [...game.answers, choice];
  game.panel.setAttribute('aria-busy', 'true');
  const result = await requestStep(game, answers, game.firstPlay && !retryOnly);
  game.panel.removeAttribute('aria-busy');
  if (!result.ok) {
    // Vor den drei Discovery-Antworten und der Gegenprobe pro Rolle ist kein Abschluss möglich.
    // Bei unklarem Ausgang nur diesen Schritt ohne Wertung wiederholen. Folgeschritte bleiben Erstspiel.
    const possibleFinish = retryOnly || (!result.rejected && answers.length >= roles.length * 4);
    const message =
      possibleFinish && !result.rejected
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
    retry.focus();
    return;
  }
  game.answers = answers;
  if (result.body.feedback) showFeedback(game, result.body, status);
  else showStep(game, result.body);
}

// Lern-Rückmeldung nach einem Praxisfall (AK-8): bessere Vorgehensweise und Grund, ohne Rollenbezug.
function showFeedback(game: Game, body: StepBody, status: HTMLElement): void {
  const feedback = body.feedback!;
  const next = el('button', { class: 'hp-btn', attrs: { type: 'button' } }, ['Weiter']);
  next.addEventListener('click', () => showStep(game, body));
  status.replaceChildren(
    el('div', { class: 'hp-feedback hp-in', attrs: { 'data-feedback': '', role: 'status' } }, [
      el('p', {}, [el('b', {}, ['Bessere Vorgehensweise: ']), feedback.better]),
      el('p', {}, [el('b', {}, ['Warum: ']), feedback.reason]),
    ]),
    el('div', { class: 'hp-nav' }, [next]),
  );
  next.focus();
}

function showStep(game: Game, body: StepBody): void {
  if (body.kind === 'task') showTask(game, body.mission, body.task);
  else showCard(game, body.card);
}

function showCard(game: Game, card: HeroCard): void {
  game.stage.tag.textContent = 'AI Heroes';
  game.stage.title.textContent = 'Dein Profil';
  game.stage.intro.textContent = 'Du entscheidest, was du als Nächstes ausprobieren möchtest.';
  const { section, heading } = renderCard(card);
  game.panel.replaceChildren(section, invitation(card, game.code));
  focusHeading(heading);
}

// Rotation 0–7 zufällig je Spiel (AK-3); 256 ist durch 8 teilbar, also gleich verteilt.
const randomRotation = () => crypto.getRandomValues(new Uint8Array(1))[0]! % roles.length;

async function start(game: Game): Promise<void> {
  const buttons = [...game.panel.querySelectorAll<HTMLButtonElement>('[data-first-play]')];
  for (const button of buttons) button.disabled = true;
  const result = await requestStep(game, []);
  if (result.ok) {
    showStep(game, result.body);
    return;
  }
  for (const button of buttons) button.disabled = false;
  game.panel.querySelector('[data-start-error]')?.remove();
  game.panel.append(el('p', { class: 'hp-error', attrs: { role: 'alert', 'data-start-error': '' } }, [result.message]));
}

const root = document.querySelector<HTMLElement>('[data-heroes-play]');
const panel = root?.querySelector<HTMLElement>('[data-panel]');
const tag = root?.querySelector<HTMLElement>('[data-tag]');
const title = root?.querySelector<HTMLElement>('[data-title]');
const intro = root?.querySelector<HTMLElement>('[data-intro]');
if (root?.dataset.heroesPlay && panel && tag && title && intro) {
  const code = root.dataset.heroesPlay;
  for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-first-play]')) {
    button.addEventListener('click', () => {
      const game: Game = {
        code,
        rotation: randomRotation(),
        firstPlay: button.dataset.firstPlay === 'true',
        answers: [],
        missions: [],
        stage: { tag, title, intro },
        panel,
      };
      void start(game);
    });
  }
}
