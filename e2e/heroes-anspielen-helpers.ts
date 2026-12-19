import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import type { Level } from '../src/domain/heroes/ruleset.ts';
import { DEMO, demoContent, chooseAnswer } from './heroes.ts';

// Gemeinsame Helfer der Abnahmetests für Schritt 11 (T-41).

export type Task = (typeof demoContent.tasks)[number];
export type Option = Task['options'][number];
type PlayState = 'card' | 'task' | 'wait';

export const START = 'Ich spiele zum ersten Mal';
export const INVITATION = 'Wie geht es für dich weiter?';
const INVALID_STATE = 'Der gespeicherte Stand ist nicht mehr gültig. Du beginnst neu.';
// Schutz gegen Endlosschleifen, falls die App nie zur Hero Card kommt.
export const MAX_TASKS = 100;

// Bewährte Regel: ergibt eine Card mit Coding Hero und Prompting als Rising.
export const roleRule = ({ role }: Task): Level => (role === 'coding' ? 3 : role === 'prompt' ? 2 : 0);

export interface PlayOptions {
  stopAt?: number;
  onTask?: (task: Task, n: number) => Promise<void>;
  onFeedback?: (task: Task, option: Option) => Promise<void>;
}

export function findTask(heading: string): Task {
  const task = demoContent.tasks.find((t) => t.text.trim() === heading.trim());
  if (!task) throw new Error(`Aufgabe nicht im Demo-Inhalt gefunden: ${heading}`);
  return task;
}

// Fehlt die gewünschte Stufe, nimmt die Hilfe die nächstliegende; erwartet wird dann deren Stufe.
export function optionFor(task: Task, level: Level): Option {
  const sorted = [...task.options].sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level));
  const option = sorted[0];
  if (!option) throw new Error(`Aufgabe ohne Optionen: ${task.id}`);
  return option;
}

export function missionNumber(task: Task): number {
  const index = demoContent.missions.findIndex((m) => m.id === task.missionId);
  if (index < 0) throw new Error(`Unbekannte Mission: ${task.missionId}`);
  return index + 1;
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function standOf(link: string): string {
  const stand = link.split('#s=')[1];
  if (!stand) throw new Error(`Link ohne Stand: ${link}`);
  return stand;
}

// Ändert ein Zeichen in der Mitte, ohne die Zeichenklasse zu verlassen.
export function manipulate(link: string): string {
  const stand = standOf(link);
  const mid = Math.floor(stand.length / 2);
  const char = stand.charAt(mid);
  let replacement = char === 'A' ? 'B' : 'A';
  if (/\d/.test(char)) replacement = String((Number(char) + 1) % 10);
  else if (/[a-z]/i.test(char)) replacement = char === char.toLowerCase() ? char.toUpperCase() : char.toLowerCase();
  const changed = stand.slice(0, mid) + replacement + stand.slice(mid + 1);
  return link.replace(`#s=${stand}`, `#s=${changed}`);
}

export function recordRequests(context: BrowserContext): string[] {
  const seen: string[] = [];
  context.on('request', (request) => seen.push(`${request.url()}\n${request.postData() ?? ''}`));
  return seen;
}

export function expectNoLeak(seen: string[], stand: string): void {
  for (const entry of seen) {
    expect(entry, 'Request enthält den Stand').not.toContain(stand);
    expect(entry, 'Request enthält den Stand (kodiert)').not.toContain(encodeURIComponent(stand));
    expect(entry, 'Request enthält den Hash-Teil').not.toContain('#s=');
  }
}

export async function boxOf(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element hat keine Position');
  return box;
}

// Zwei Animationsframes abwarten, damit nachlaufende Klicks und Stile wirksam sind.
export async function settle(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

export async function currentHeading(page: Page): Promise<string> {
  const heading = page.locator('[data-task] h2').first();
  await expect(heading).toBeVisible();
  return (await heading.innerText()).trim();
}

async function nextState(page: Page, previous: string): Promise<PlayState> {
  if (await page.locator('[data-hero-card]').first().isVisible()) return 'card';
  const heading = page.locator('[data-task] h2').first();
  if (!(await heading.isVisible())) return 'wait';
  const text = (await heading.innerText()).trim();
  return text && text !== previous ? 'task' : 'wait';
}

export async function waitForNext(page: Page, previous: string): Promise<PlayState> {
  const result: { state: PlayState } = { state: 'wait' };
  await expect
    .poll(async () => {
      result.state = await nextState(page, previous);
      return result.state;
    })
    .not.toBe('wait');
  return result.state;
}

export async function startFirstGame(page: Page): Promise<void> {
  await page.goto(DEMO);
  await page.getByRole('button', { name: START }).click();
  await currentHeading(page);
}

// Eigene Schleife nach dem Muster von playToCard, damit sie bei Frage N anhalten
// und je Aufgabe bzw. Rückmeldung prüfen kann.
export async function playUntil(
  page: Page,
  choose: (task: Task) => Level,
  options: PlayOptions = {},
  firstNumber = 1,
): Promise<Task[]> {
  const played: Task[] = [];
  for (let n = firstNumber; n < firstNumber + MAX_TASKS; n++) {
    if (n === options.stopAt) return played;
    const heading = await currentHeading(page);
    const task = findTask(heading);
    await options.onTask?.(task, n);
    const option = optionFor(task, choose(task));
    await chooseAnswer(page, option.text);
    if (task.dimension === 'competence') {
      await expect(page.locator('[data-feedback]')).toBeVisible();
      await options.onFeedback?.(task, option);
      await page.getByRole('button', { name: 'Weiter', exact: true }).click();
    }
    played.push(task);
    if ((await waitForNext(page, heading)) === 'card') return played;
  }
  throw new Error('Keine Hero Card erreicht');
}

export async function finishAndReadCard(page: Page, fromNumber: number): Promise<string> {
  await playUntil(page, roleRule, {}, fromNumber);
  const card = page.locator('[data-hero-card]');
  await expect(card).toBeVisible();
  return card.innerText();
}

export async function saveLink(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Stand speichern' }).click();
  const field = page.getByLabel('Weiterspiel-Link');
  await expect(field).toBeVisible();
  return field.inputValue();
}

export async function expectInvalidStart(page: Page): Promise<void> {
  await expect(page.locator('[role="alert"]').filter({ hasText: INVALID_STATE })).toBeVisible();
  await expect(page.getByRole('button', { name: START })).toBeVisible();
  // Der Fortsetzen-Hinweis gehört nur zu einem gültigen Stand.
  await expect(page.getByText(RESUME_NOTICE)).toHaveCount(0);
}

export async function expectResumedAt(page: Page, heading: string, n: number): Promise<void> {
  await expect(page.locator('[data-task] h2').first()).toHaveText(heading);
  await expect(page.getByRole('button', { name: START })).toHaveCount(0);
  const mission = missionNumber(findTask(heading));
  await expect(page.locator('[data-progress]')).toHaveText(`Frage ${n} · Mission ${mission} von 3`);
}

export const RESUME_NOTICE = 'Du setzt ein gespeichertes Spiel fort.';
export const RETURNING = 'Ich habe schon einmal gespielt';

// Öffnet den Weiterspiel-Link in einer neuen Seite und prüft die Erstspiel-Frage vor der Wahl.
// Gesammelt werden die JSON-Bodies aller Step-Requests dieser Seite, damit der Test die gewählte Erstspiel-Angabe prüfen kann.
export async function openResumeLink(
  context: BrowserContext,
  link: string,
): Promise<{ page: Page; stepBodies: unknown[] }> {
  const page = await context.newPage();
  const stepBodies: unknown[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/heroes/step') stepBodies.push(request.postDataJSON());
  });
  await page.goto(link);
  await expect(page.getByText(RESUME_NOTICE)).toBeVisible();
  await expect(page.getByRole('button', { name: START })).toBeVisible();
  await expect(page.getByRole('button', { name: RETURNING })).toBeVisible();
  await expect(page.locator('[data-task] h2')).toHaveCount(0);
  return { page, stepBodies };
}

// Jede Step-Anfrage nach dem Fortsetzen trägt die gewählte Erstspiel-Angabe; ohne Anfrage wäre die Prüfung wertlos.
export function expectFirstPlaySent(stepBodies: unknown[], firstPlay: boolean): void {
  expect(stepBodies.length).toBeGreaterThan(0);
  for (const body of stepBodies) expect(body).toMatchObject({ firstPlay });
}
