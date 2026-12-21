import { expect, test, type Page } from '@playwright/test';
import { chooseAnswer, demoContent } from './heroes.ts';
import { firstPlays, withHeroGroup } from './heroes-db.ts';

test.use({ reducedMotion: 'reduce' });

test('Doppelklick und verlorene Abschlussantwort zählen nur einmal', async ({ page }) => {
  const code = 'TEST765432';
  await withHeroGroup(code, demoContent, async () => {
    const finals: boolean[] = [];
    const cookies: string[] = [];
    await page.route('/api/heroes/step', async (route) => {
      const request = route.request();
      if (await request.headerValue('cookie')) cookies.push('cookie');
      const { answers, firstPlay } = request.postDataJSON() as { answers: unknown[]; firstPlay: boolean };
      if (answers.length !== 32) return route.continue();
      finals.push(firstPlay);
      if (finals.length === 1) {
        const response = await route.fetch();
        expect(await response.json()).toMatchObject({ kind: 'card' });
        return route.abort();
      }
      return route.continue();
    });
    await page.goto('/heroes/' + code);
    await doubleClickFinish(page);
    await expect(page.getByRole('alert')).toContainText('Wir konnten den Abschluss nicht bestätigen');
    expect(finals).toEqual([true]);
    expect(await firstPlays(code)).toBe(1);
    await page.getByRole('button', { name: 'Ergebnis ohne erneute Wertung abrufen' }).click();
    await page.getByRole('button', { name: 'Weiter', exact: true }).click();
    await expect(page.locator('[data-hero-card] [data-interest]')).toHaveCount(8);
    expect(finals).toEqual([true, false]);
    expect(await firstPlays(code)).toBe(1);
    expect(cookies).toEqual([]);
    expect(await page.context().cookies()).toEqual([]);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  });
});

async function doubleClickFinish(page: Page) {
  await page.getByText('Ich spiele zum ersten Mal', { exact: true }).click();
  const heading = page.locator('[data-task] h2');
  for (let i = 1; i <= 32; i++) {
    await expect(heading).toBeFocused();
    const text = await heading.innerText();
    const task = demoContent.tasks.find((t) => t.text === text)!;
    const option = task.options.find((o) => o.level === 0)!;
    if (i === 32) {
      await page.getByRole('radio', { name: option.text, exact: true }).click();
      await page.getByRole('button', { name: 'Antwort bestätigen' }).evaluate((b: HTMLButtonElement) => {
        b.click();
        b.click();
      });
      break;
    }
    await chooseAnswer(page, option.text);
    if (task.dimension === 'competence') await page.getByRole('button', { name: 'Weiter', exact: true }).click();
    await expect(heading).not.toHaveText(text);
  }
}
