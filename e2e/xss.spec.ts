import { expect, test } from '@playwright/test';
import type { QuizContent } from '../src/domain/content.ts';
import { insertQuiz, removeQuiz } from './db.ts';
import { playThrough } from './quest.ts';

// AK-22: Eingegebenes HTML oder Script in Quiz-Inhalten wird als Text angezeigt und nie ausgeführt.
const SLUG = 'e2e-xss';
const payload = (field: string) =>
  `<img src=x onerror="window.__xss='${field}'"><script>window.__xss='${field}'</script>`;

function evilQuiz(): QuizContent {
  return {
    intro: payload('intro'),
    disclaimer: payload('disclaimer'),
    areas: [{ id: 'a', name: payload('area'), badge: payload('badge'), tip: payload('tip') }],
    questions: [
      {
        id: 'q1',
        areaId: 'a',
        text: payload('question'),
        explanation: payload('explanation'),
        answers: [
          { id: 'q1-1', text: payload('answer1'), points: 0 },
          { id: 'q1-2', text: payload('answer2'), points: 3 },
        ],
      },
    ],
    ranks: [{ minPercent: 0, name: payload('rank'), text: payload('rankText') }],
    rules: {
      badgeThreshold: 0.8,
      tipThreshold: 0.8,
      maxTips: 2,
      allGoodTip: payload('allGood'),
      xp: { enabled: true, perPoint: 10, streakBonus: 5, streakMax: 4 },
      streakBadge: { enabled: true, name: payload('streakBadge'), length: 2 },
    },
  };
}

test.beforeAll(() => insertQuiz(SLUG, evilQuiz()));
test.afterAll(() => removeQuiz(SLUG));

test('Schadcode in allen Textfeldern wird nicht ausgeführt', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => dialogs.push(d.message()));
  await page.goto(`/q/${SLUG}`);
  await expect(page.locator('main p.mut').first()).toContainText('<img src=x onerror=');
  await playThrough(page, () => 0);
  await expect(page.locator('main .tip').first()).toContainText('<script>');
  expect(await page.evaluate(() => (window as unknown as { __xss?: string }).__xss)).toBeUndefined();
  expect(await page.locator('main img, main script').count()).toBe(0);
  expect(dialogs).toEqual([]);
});
