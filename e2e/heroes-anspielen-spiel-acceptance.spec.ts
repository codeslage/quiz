import { test, expect, devices, type Page } from '@playwright/test';
import type { Level } from '../src/domain/heroes/ruleset.ts';
import { DEMO, demoContent, ROLE_NAMES } from './heroes.ts';
import {
  MAX_TASKS,
  START,
  boxOf,
  currentHeading,
  findTask,
  missionNumber,
  optionFor,
  playUntil,
  roleRule,
  settle,
  startFirstGame,
  waitForNext,
  type Option,
  type Task,
} from './heroes-anspielen-helpers.ts';

// Abnahmetests für Schritt 11 (T-41): Rückmeldung, Touch-Bug, Fortschritt.

const MISSION_IDS = ['saisonstart', 'hochbetrieb', 'bewaehrungsprobe'];
// Rollennamen erscheinen als „… Hero“; die Rückmeldung darf keinen nennen.
const ROLE_NAME = /\bHero\b/;
const FEEDBACK_CYCLE: Level[] = [3, 2, 0];
const roleNames = Object.values(ROLE_NAMES).filter((name): name is string => typeof name === 'string');

// defaultBrowserType aus dem Geräteprofil darf in einer describe-Gruppe nicht gesetzt
// werden, daher nur die Felder für Ansicht und Touch übernehmen.
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];

function headlineFor(level: number): string {
  if (level === 3) return 'Richtig!';
  if (level === 2) return 'Fast';
  return 'Bessere Vorgehensweise';
}

async function expectFeedback(page: Page, task: Task, option: Option): Promise<string> {
  const box = page.locator('[data-feedback]');
  const feedback = task.feedback;
  if (!feedback) throw new Error(`Praxisfall ohne feedback im Demo-Inhalt: ${task.id}`);
  const lines = (await box.innerText())
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const headline = headlineFor(option.level);
  expect(lines[0], `Erste Zeile bei Stufe ${option.level}`).toBe(headline);
  await expect(box).toContainText(`Warum: ${feedback.reason}`);
  const prefix = option.level === 3 ? 'So geht’s: ' : 'Bessere Vorgehensweise: ';
  await expect(box).toContainText(`${prefix}${feedback.better}`);
  await expect(box).not.toContainText(ROLE_NAME);
  for (const name of roleNames) await expect(box).not.toContainText(name);
  return headline;
}

async function expectOptionsLookAlike(page: Page): Promise<void> {
  const radios = page.getByRole('radio');
  await expect(radios.first()).toBeVisible();
  const styles = await radios.evaluateAll((elements) =>
    elements.map((el) => {
      const style = getComputedStyle(el);
      return `${style.borderColor} | ${style.backgroundColor}`;
    }),
  );
  expect(new Set(styles).size, `Optionen sehen unterschiedlich aus: ${styles.join(', ')}`).toBe(1);
  const count = await radios.count();
  for (let i = 0; i < count; i++) {
    await expect(radios.nth(i)).not.toBeChecked();
    await expect(radios.nth(i)).not.toHaveAttribute('aria-checked', 'true');
  }
}

// Sammelt alle Hover-Regeln für Optionen und Knöpfe und merkt sich, ob sie
// unter @media (hover: hover) stehen. Ohne diese Bedingung bleibt der Hover-Stil
// auf Touch-Geräten nach dem Tippen kleben (Bug zu AK-37).
async function hoverRules(page: Page): Promise<{ selector: string; guarded: boolean }[]> {
  return page.evaluate(() => {
    const found: { selector: string; guarded: boolean }[] = [];
    const visit = (rules: CSSRuleList, guarded: boolean): void => {
      for (const rule of Array.from(rules)) {
        let inner = guarded;
        if (rule instanceof CSSMediaRule) {
          inner = guarded || (rule.conditionText || rule.media.mediaText).includes('hover: hover');
        } else if (rule instanceof CSSStyleRule) {
          const selector = rule.selectorText;
          const targeted = selector.includes('.hp-opt') || selector.includes('.hp-btn');
          if (selector.includes(':hover') && targeted) found.push({ selector, guarded });
        }
        if ('cssRules' in rule) visit((rule as CSSGroupingRule).cssRules, inner);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        // Fremde Stylesheets sind nicht lesbar; sie gehören nicht zur App.
        continue;
      }
      visit(rules, false);
    }
    return found;
  });
}

async function tapAnswer(page: Page, task: Task): Promise<void> {
  const option = optionFor(task, roleRule(task));
  await page.getByRole('radio', { name: option.text, exact: true }).tap();
  await page.getByRole('button', { name: 'Antwort bestätigen' }).tap();
  if (task.dimension !== 'competence') return;
  await expect(page.locator('[data-feedback]')).toBeVisible();
  await page.getByRole('button', { name: 'Weiter', exact: true }).tap();
}

// Spielt per Tippen bis zur Card und prüft nach jedem Wechsel die Optionen.
async function tapThroughGame(page: Page): Promise<void> {
  for (let guard = 0; guard < MAX_TASKS; guard++) {
    const heading = await currentHeading(page);
    const task = findTask(heading);
    await tapAnswer(page, task);
    if ((await waitForNext(page, heading)) === 'card') return;
    await settle(page);
    await expectOptionsLookAlike(page);
  }
  throw new Error('Keine Hero Card erreicht');
}

async function expectProgress(page: Page, task: Task, n: number): Promise<void> {
  const progress = page.locator('[data-progress]');
  await expect(progress).toHaveText(`Frage ${n} · Mission ${missionNumber(task)} von 3`);
  await expect(progress).not.toHaveText(/von \d{2}/);
  const heading = page.locator('[data-task] h2').first();
  expect((await boxOf(progress)).y).toBeLessThan((await boxOf(heading)).y);
}

test.use({ reducedMotion: 'reduce' });

test('AK-8: Rückmeldung nach Praxisfällen zeigt Richtig!, Fast oder Bessere Vorgehensweise mit Warum', async ({
  page,
}) => {
  let competenceCount = 0;
  const choose = (task: Task): Level =>
    task.dimension === 'competence' ? (FEEDBACK_CYCLE[competenceCount++ % FEEDBACK_CYCLE.length] ?? 0) : 0;
  const seenHeadlines = new Set<string>();
  await startFirstGame(page);
  await playUntil(page, choose, {
    onFeedback: async (task, option) => {
      seenHeadlines.add(await expectFeedback(page, task, option));
    },
  });
  expect([...seenHeadlines].sort()).toEqual(['Bessere Vorgehensweise', 'Fast', 'Richtig!']);
});

test('AK-38: Fortschritt zeigt über jeder Aufgabe „Frage N · Mission M von 3“ ohne Gesamtzahl', async ({ page }) => {
  expect(demoContent.missions.map((m) => m.id)).toEqual(MISSION_IDS);
  await startFirstGame(page);
  const played = await playUntil(page, roleRule, {
    onTask: (task, n) => expectProgress(page, task, n),
  });
  expect(played.length).toBeGreaterThan(1);
});

test.describe('Touch', () => {
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test('AK-37: nach Tippen auf Weiter ist keine Option der neuen Aufgabe vorausgewählt oder hervorgehoben', async ({
    page,
  }) => {
    await page.goto(DEMO);
    await page.getByRole('button', { name: START }).tap();
    await currentHeading(page);
    const rules = await hoverRules(page);
    // Ohne Treffer würde die folgende Prüfung leer bestehen.
    expect(rules.length, 'Keine Hover-Regel für .hp-opt oder .hp-btn gefunden').toBeGreaterThan(0);
    const unguarded = rules.filter((rule) => !rule.guarded).map((rule) => rule.selector);
    expect(unguarded, 'Hover-Regeln außerhalb von @media (hover: hover)').toEqual([]);
    await tapThroughGame(page);
    await expect(page.locator('[data-hero-card]')).toBeVisible();
  });
});
