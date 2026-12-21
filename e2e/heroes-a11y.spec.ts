import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { DEMO } from './heroes.ts';

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
}

// Tab in die Antwortgruppe, Leertaste wählt die erste Option, Tab und Enter bestätigen.
async function answerByKeyboard(page: Page, check: boolean) {
  const option = page.getByRole('radio').first();
  await page.keyboard.press('Tab');
  await expect(option).toBeFocused();
  await page.keyboard.press('Space');
  await expect(option).toBeChecked();
  if (check) await checkAccessibility(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Antwort bestätigen' })).toBeFocused();
  await page.keyboard.press('Enter');
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`AI Heroes per Tastatur und ohne Bewegung bis zum Ergebnis (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto(DEMO);
    await checkAccessibility(page);
    const start = page.getByRole('button', { name: 'Ich spiele zum ersten Mal' });
    for (let i = 0; i < 6 && !(await start.evaluate((el) => el.matches(':focus'))); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(start).toBeFocused();
    await page.keyboard.press('Enter');
    const heading = page.locator('[data-task] h2');
    const card = page.locator('[data-hero-card]');
    const next = page.getByRole('button', { name: 'Weiter', exact: true });
    let checkedFeedback = false;
    for (let step = 0; step < 48; step++) {
      await expect(heading).toBeFocused();
      if (step === 0) {
        await expect(page.locator('[data-task]')).toHaveCSS('animation-name', 'none');
        await checkAccessibility(page);
      }
      const previous = await heading.innerText();
      await answerByKeyboard(page, step === 0);
      await expect(heading.filter({ hasNotText: previous }).or(next).or(card)).toBeVisible();
      if (await next.isVisible()) {
        // Fokus erst auf der Rückmeldung (Screenreader), dann per Tab auf „Weiter“.
        await expect(page.locator('[data-feedback]')).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(next).toBeFocused();
        if (!checkedFeedback) {
          await expect(page.locator('[data-feedback]')).toHaveCSS('animation-name', 'none');
          await checkAccessibility(page);
          checkedFeedback = true;
        }
        await page.keyboard.press('Enter');
      }
      if (await card.isVisible()) break;
    }
    expect(checkedFeedback).toBe(true);
    await expect(card.getByRole('heading', { level: 2, name: 'Deine Hero Card' })).toBeFocused();
    await expect(card).toHaveCSS('animation-name', 'none');
    await checkAccessibility(page);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Hero Card drucken' })).toBeFocused();
    await page.evaluate(() => {
      window.print = () => document.body.setAttribute('data-printed', '');
    });
    await page.keyboard.press('Enter');
    await expect(page.locator('body')).toHaveAttribute('data-printed', '');
  });
}
