import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO } from './heroes.ts';
import {
  START,
  currentHeading,
  expectResumedAt,
  finishAndReadCard,
  playUntil,
  roleRule,
  startFirstGame,
} from './heroes-anspielen-helpers.ts';

const SAVE_CODE_TEXT = /Dein Spielcode: [A-Z2-7]{5}-[A-Z2-7]{5}/;
const NOT_FOUND = 'Spielcode nicht gefunden oder abgelaufen.';
const RESUMED = 'Du setzt ein gespeichertes Spiel fort.';
const HINT = 'Mit diesem Code kannst du 7 Tage lang über den Spiel-Link deiner Gruppe weiterspielen.';
const SAVE_AT = 3;

async function saveGameAt(page: Page, question: number) {
  await page.goto(DEMO);
  await startFirstGame(page);
  await playUntil(page, roleRule, { stopAt: question });
  const heading = await currentHeading(page);
  await page.getByRole('button', { name: 'Stand speichern' }).click();
  const display = page.locator('[data-save-code]');
  await expect(display).toHaveText(SAVE_CODE_TEXT);
  const code = (await display.textContent())?.match(/[A-Z2-7]{5}-[A-Z2-7]{5}/)?.[0] ?? '';
  return { code, heading };
}

async function enterCode(page: Page, code: string) {
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Spielstand fortsetzen' }).click();
  await page.getByLabel('Spielcode').fill(code);
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click();
}

// Neuer Kontext ohne lokalen Speicher: Der Stand muss vom Server kommen.
async function withFreshPage(browser: Browser, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext();
  try {
    await run(await context.newPage());
  } finally {
    await context.close();
  }
}

async function resumeAsReturning(page: Page, code: string) {
  await enterCode(page, code);
  await expect(page.getByText(RESUMED)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ich spiele zum ersten Mal' })).toBeVisible();
  await page.getByRole('button', { name: 'Ich habe schon einmal gespielt' }).click();
}

async function expectRejected(page: Page) {
  await expect(page.getByRole('alert')).toContainText(NOT_FOUND);
  await expect(page.getByLabel('Spielcode')).toBeVisible();
}

test.describe('Stand speichern', () => {
  test('AK-39 Stand speichern zeigt Spielcode und Hinweis, die URL bleibt ohne #', async ({ page }) => {
    const { code } = await saveGameAt(page, SAVE_AT);
    expect(code).not.toBe('');
    await expect(page.getByText(HINT.slice(0, 40))).toBeVisible();
    await expect(page.getByRole('button', { name: 'Code kopieren' })).toBeVisible();
    expect(page.url()).not.toContain('#');
  });

  test('AK-39 erneutes Speichern im selben Spiel zeigt denselben Code', async ({ page }) => {
    const { code } = await saveGameAt(page, SAVE_AT);
    await page.getByRole('button', { name: 'Stand speichern' }).click();
    await expect(page.locator('[data-save-code]')).toContainText(code);
  });
});

test.describe('Code kopieren', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('AK-39 Code kopieren legt den Spielcode in die Zwischenablage', async ({ page }) => {
    const { code } = await saveGameAt(page, SAVE_AT);
    await page.getByRole('button', { name: 'Code kopieren' }).click();
    await expect(page.getByText('Code kopiert')).toBeVisible();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    // Format in der Zwischenablage ist offen, deshalb ohne Bindestrich vergleichen.
    expect(clipboard.replaceAll('-', '')).toBe(code.replaceAll('-', ''));
  });
});

test.describe('Spielstand fortsetzen', () => {
  test('AK-39 ein gültiger Code setzt an derselben Frage fort', async ({ page, browser }) => {
    const { code, heading } = await saveGameAt(page, SAVE_AT);
    await withFreshPage(browser, async (fresh) => {
      await resumeAsReturning(fresh, code);
      await expectResumedAt(fresh, heading, SAVE_AT);
    });
  });

  test('AK-39 ein ungültiger Code wird mit der Meldung abgelehnt', async ({ page }) => {
    await enterCode(page, 'AAAAA-22222');
    await expectRejected(page);
  });

  test('AK-39 nach dem Abschluss ist der fortgesetzte Code ungültig', async ({ page, browser }) => {
    const { code, heading } = await saveGameAt(page, SAVE_AT);
    await withFreshPage(browser, async (fresh) => {
      await resumeAsReturning(fresh, code);
      await expectResumedAt(fresh, heading, SAVE_AT);
      await finishAndReadCard(fresh, SAVE_AT);
    });
    await withFreshPage(browser, async (fresh) => {
      await enterCode(fresh, code);
      await expectRejected(fresh);
    });
  });
});

test.describe('Startseite ohne Weiterspiel-Link', () => {
  test('AK-39 ein alter #s=-Link zeigt die normale Startseite ohne Meldung', async ({ page }) => {
    await page.goto(DEMO + '#s=abc');
    await expect(page.getByRole('button', { name: START })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('AK-33 der Hinweistext nennt die Speicherung auf Wunsch', async ({ page }) => {
    await page.goto(DEMO);
    await expect(page.locator('[data-privacy]')).toContainText('außer du wählst „Stand speichern“');
  });
});
