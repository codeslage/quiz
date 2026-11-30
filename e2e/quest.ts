import { expect, type Page } from '@playwright/test';
import type { QuizContent } from '../src/domain/content.ts';

export const QUEST = '/q/ki-kompetenz-quest';

export async function quizContent(page: Page): Promise<QuizContent> {
  return JSON.parse((await page.locator('[data-quiz]').getAttribute('data-quiz')) ?? '{}');
}

// Spielt alle Fragen durch; `choose` liefert je Frage den Index der Antwort.
export async function playThrough(page: Page, choose: (q: QuizContent['questions'][number], i: number) => number) {
  const quiz = await quizContent(page);
  await page.getByRole('button', { name: 'Quiz starten' }).click();
  for (const [i, question] of quiz.questions.entries()) {
    await expect(page.getByRole('heading', { level: 2, name: question.text })).toBeVisible();
    await page.locator('button.opt').nth(choose(question, i)).click();
    await page
      .getByRole('button', { name: i === quiz.questions.length - 1 ? 'Auswertung ansehen' : 'Nächste Frage' })
      .click();
  }
}

export const best = (q: QuizContent['questions'][number]) =>
  q.answers.findIndex((a) => a.points === Math.max(...q.answers.map((x) => x.points)));
