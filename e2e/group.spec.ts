import { expect, test } from '@playwright/test';
import { countGroupRuns, insertGroup, insertGroupRuns } from './db.ts';
import { best, playThrough, QUEST, quizContent } from './quest.ts';

// AK-8 (Gruppen-Links), AK-9 (Vergleich ab 5 anderen Durchgängen der Gruppe, in 5-%-Schritten).
const CODE = 'E2EGRUPPE2';
const LINK = `${QUEST}/g/${CODE}`;

test.beforeEach(() => insertGroup('ki-kompetenz-quest', CODE));

test('ein unbekannter Gruppen-Code zeigt dieselbe Seite wie ein unbekanntes Quiz', async ({ page }) => {
  expect((await page.goto(`${QUEST}/g/UNBEKANNT2`))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Quiz nicht gefunden' })).toBeVisible();
});

test('ein Durchgang über den Gruppen-Link zählt zur Gruppe, Vergleich erst ab 5 anderen', async ({ page }) => {
  await page.goto(LINK);
  await expect(page.locator('[data-privacy]')).toContainText('auch für deine Gruppe');
  await playThrough(page, best);
  await expect(page.locator('[data-rank]')).toHaveText('Meister');
  expect(await countGroupRuns(CODE)).toBe(1);
  await expect(page.locator('[data-compare]')).toContainText('Noch zu wenige Teilnahmen');
  await expect(page.locator('[data-compare]')).toContainText('deiner Gruppe');
});

test('ab 5 anderen Durchgängen zeigt die Ergebnisseite den gerundeten Durchschnitt der Gruppe', async ({ page }) => {
  await page.goto(LINK);
  const quiz = await quizContent(page);
  const areas = quiz.areas.map((a) => ({ id: a.id, name: a.name, percent: 62 }));
  await insertGroupRuns(CODE, 5, { percent: 62, areas, rank: { name: 'Profi', text: '' } });
  await playThrough(page, best);
  const block = page.locator('[data-compare]');
  await expect(block).toContainText('Durchschnitt deiner Gruppe: 60 % · du: 100 %');
  await expect(block.locator('.row')).toHaveCount(5);
  await expect(block.locator('.row').first()).toContainText('du 100 % · Ø 60 %');
});
