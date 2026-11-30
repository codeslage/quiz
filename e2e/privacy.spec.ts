import { expect, test } from '@playwright/test';
import { countRuns } from './db.ts';
import { best, playThrough, QUEST } from './quest.ts';

// AK-5: Ein abgeschlossener Durchgang wird gespeichert, ein abgebrochener nicht.
// AK-6: keine Cookies, kein lokaler Speicher. AK-20: Ablehnung ist für die spielende Person sichtbar.
test('ein abgeschlossener Durchgang wird gespeichert, ohne Cookies und ohne lokalen Speicher', async ({
  page,
  context,
}) => {
  const before = await countRuns();
  await page.goto(QUEST);
  await playThrough(page, best);
  await expect(page.locator('[data-rank]')).toHaveText('Meister');
  expect(await countRuns()).toBe(before + 1);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('ein abgebrochener Durchgang wird nicht gespeichert', async ({ page }) => {
  const before = await countRuns();
  await page.goto(QUEST);
  await page.getByRole('button', { name: 'Quiz starten' }).click();
  await page.locator('button.opt').first().click();
  await page.goto('about:blank');
  expect(await countRuns()).toBe(before);
});

test('eine abgelehnte Einsendung zeigt die Meldung und das Ergebnis', async ({ page }) => {
  await page.route('**/api/runs', (route) =>
    route.fulfill({ status: 429, json: { error: 'Zu viele Einsendungen. Bitte später noch einmal versuchen.' } }),
  );
  await page.goto(QUEST);
  await playThrough(page, best);
  await expect(page.getByRole('alert')).toHaveText(
    'Dein Ergebnis konnte nicht gespeichert werden. Zu viele Einsendungen. Bitte später noch einmal versuchen.',
  );
  await expect(page.locator('[data-rank]')).toHaveText('Meister');
});
