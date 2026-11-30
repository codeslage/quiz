import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { best, playThrough, QUEST } from './quest.ts';

// AK-24: Tastatur, Fokus beim Fragenwechsel, Hell/Dunkel, reduzierte Bewegung, keine axe-Verstöße.
async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).include('main').analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

const focusedText = (page: Page) => page.evaluate(() => document.activeElement?.textContent ?? '');

test('mit der Tastatur spielbar, Fokus springt auf die neue Frage', async ({ page }) => {
  await page.goto(QUEST);
  await page.getByRole('button', { name: 'Quiz starten' }).focus();
  await page.keyboard.press('Enter');
  const first = page.getByRole('heading', { level: 2 });
  await expect(first).toBeFocused();
  const firstText = await first.textContent();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Nächste Frage' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).toBeFocused();
  expect(await focusedText(page)).not.toBe(firstText);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`keine axe-Verstöße auf Start, Frage und Ergebnis (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(QUEST);
    await axe(page);
    await page.getByRole('button', { name: 'Quiz starten' }).click();
    await page.locator('button.opt').first().click();
    // Erst nach dem Einblenden der Rückmeldung prüfen; während der Animation ist sie absichtlich blasser.
    await page.locator('.fb').evaluate((n) => Promise.all(n.getAnimations().map((a) => a.finished)));
    await axe(page);
    for (const choose of [best, (q: Parameters<typeof best>[0], i: number) => i % q.answers.length]) {
      await page.goto(QUEST);
      await playThrough(page, choose);
      await expect(page.locator('[data-rank]')).toBeVisible();
      await axe(page);
    }
  });
}

test('Dunkelmodus ändert die Farben', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(QUEST);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(16, 23, 29)');
});

test('reduzierte Bewegung schaltet die Animation ab', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(QUEST);
  await page.getByRole('button', { name: 'Quiz starten' }).click();
  await page.locator('button.opt').first().click();
  expect(await page.locator('.fb').evaluate((n) => getComputedStyle(n).animationName)).toBe('none');
});
