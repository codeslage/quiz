import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import type { HeroContent, HeroTask } from '../src/domain/heroes/content.ts';
import type { Level } from '../src/domain/heroes/ruleset.ts';
import { DEMO_PLAY_CODE } from '../src/server/heroes/demo.ts';

// Spielhilfen für AI Heroes (wie e2e/quest.ts für das Quiz). Das E2E liest den Demo-Inhalt, um Aufgaben am Text zu
// erkennen und Antworten nach Stufe zu wählen (Plan 02, Teststrategie); die Seite selbst kennt beides nicht.
export const DEMO = `/heroes/${DEMO_PLAY_CODE}`;

export const demoContent = JSON.parse(
  readFileSync(new URL('../seed/ai-heroes-demo/content.json', import.meta.url), 'utf8'),
) as HeroContent;

// Rollennamen aus der Spec (Abschnitt „Rollen“); vor dem Reveal nennt sie keine Seite (AK-7).
export const ROLE_NAMES = [
  'Automation Hero',
  'Coding Hero',
  'Process Architect',
  'Prompt Master',
  'Data Detective',
  'Creative Hero',
  'AI Guardian',
  'AI Ambassador',
];

function taskByText(text: string): HeroTask {
  const task = demoContent.tasks.find((t) => t.text === text);
  if (!task) throw new Error(`Aufgabe nicht im Demo-Inhalt: ${text}`);
  return task;
}

const taskHeading = (page: Page) => page.locator('[data-task] h2');

// Wartet, bis der Fokus auf einer neuen Überschrift steht (nächste Aufgabe oder Card, AK-37).
async function focusMovesOn(page: Page, previous: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((prev) => {
        const active = document.activeElement;
        return active instanceof HTMLHeadingElement && active.textContent !== prev;
      }, previous),
    )
    .toBe(true);
}

// Wählt eine Option und bestätigt sie. Die Auswahl allein sendet nichts, erst „Antwort bestätigen“.
export async function chooseAnswer(page: Page, optionText: string): Promise<void> {
  await page.getByRole('radio', { name: optionText, exact: true }).click();
  await page.getByRole('button', { name: 'Antwort bestätigen', exact: true }).click();
}

export interface PlayHooks {
  // vor der Antwort, mit der angezeigten Aufgabe
  onTask?: (task: HeroTask) => Promise<void>;
  // nach einem Praxisfall, solange die Rückmeldung zu sehen ist
  onFeedback?: (task: HeroTask) => Promise<void>;
}

// Startet als Erstspiel und spielt bis zur Hero Card; `choose` liefert je Aufgabe die Stufe der gewählten Option.
export async function playToCard(page: Page, choose: (task: HeroTask) => Level, hooks: PlayHooks = {}) {
  await page.getByRole('button', { name: 'Ich spiele zum ersten Mal' }).click();
  const played: HeroTask[] = [];
  for (let step = 0; step <= 48; step++) {
    if (await page.locator('[data-hero-card]').isVisible()) return played;
    const text = (await taskHeading(page).textContent()) ?? '';
    await expect(taskHeading(page)).toBeFocused();
    const task = taskByText(text);
    played.push(task);
    await hooks.onTask?.(task);
    const level = choose(task);
    const option = task.options.find((o) => o.level === level);
    if (!option) throw new Error(`Aufgabe ${task.id}: keine Option mit der gewünschten Stufe`);
    await chooseAnswer(page, option.text);
    if (task.dimension === 'competence') {
      await expect(page.locator('[data-feedback]')).toBeVisible();
      await hooks.onFeedback?.(task);
      await page.getByRole('button', { name: 'Weiter', exact: true }).click();
    }
    await focusMovesOn(page, text);
  }
  throw new Error('Spiel endet nicht');
}
