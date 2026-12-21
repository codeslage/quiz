import { expect, test, type Page } from '@playwright/test';
import { demoContent } from './heroes.ts';
import { withHeroGroup } from './heroes-db.ts';

const code = 'TEST234567';
const marker = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';

function markedContent() {
  const content = structuredClone(demoContent);
  for (const key of ['title', 'intro', 'notice'] as const) content.story[key] += marker;
  for (const mission of content.missions) {
    mission.title += marker;
    mission.intro += marker;
  }
  for (const context of content.contexts) context.name += marker;
  for (const task of content.tasks) {
    task.text += marker;
    for (const option of task.options) option.text += marker;
    if (task.feedback) {
      task.feedback.better += marker;
      task.feedback.reason += marker;
    }
  }
  for (const role of content.roles) {
    role.nextStep += marker;
    role.offer += marker;
  }
  return content;
}

async function checkRendering(page: Page) {
  await expect(page.locator('[data-heroes-play] :is(img, script)')).toHaveCount(0);
  expect(await page.evaluate(() => '__xss' in window)).toBe(false);
}

test('AK-32: HTML in allen Inhaltsfeldern bleibt im Spiel reiner Text', async ({ page }) => {
  const content = markedContent();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withHeroGroup(code, content, async () => {
    await page.goto(`/heroes/${code}`);
    await expect(page.locator('[data-title]')).toHaveText(content.story.title);
    await expect(page.locator('[data-intro]')).toHaveText(content.story.intro);
    await expect(page.locator('[data-privacy]')).toContainText(content.story.notice);
    await checkRendering(page);
    await page.locator('[data-first-play="true"]').click();
    const heading = page.locator('[data-task] h2');
    const card = page.locator('[data-hero-card]');
    let feedbackSeen = false;
    for (let step = 0; step < 48; step++) {
      await expect(heading.or(card)).toBeVisible();
      if (await card.isVisible()) break;
      await expect(page.locator('[data-title]')).toContainText(marker);
      await expect(page.locator('[data-intro]')).toContainText(marker);
      const text = await heading.innerText();
      const task = content.tasks.find((t) => t.text === text);
      if (!task) throw new Error(`Unerwartete Aufgabe: ${text}`);
      const options = page.locator('[data-task] [role=radio]');
      await expect(options).toContainText(task.options.map(() => marker));
      await checkRendering(page);
      await options.first().click();
      await page.getByRole('button', { name: 'Antwort bestätigen', exact: true }).click();
      if (task.feedback) {
        const feedback = page.locator('[data-feedback]');
        await expect(feedback).toContainText(task.feedback.better);
        await expect(feedback).toContainText(task.feedback.reason);
        await checkRendering(page);
        feedbackSeen = true;
        await page.getByRole('button', { name: 'Weiter', exact: true }).click();
      }
      await expect(heading.filter({ hasNotText: text }).or(card)).toBeVisible();
    }
    await expect(card).toBeVisible();
    expect(feedbackSeen).toBe(true);
    await checkRendering(page);
  });
});
