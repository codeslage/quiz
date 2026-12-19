import type { HeroTask, PublishedContent } from './content.ts';
import { findOption, findTask, phaseOf, type Answer } from './evidence.ts';
import type { Level } from './ruleset.ts';

export type TallyCell = Readonly<Pick<HeroTask, 'role' | 'dimension'> & { level: Level }>;

// Ein abgeschlossener Durchgang enthält genau eine Discovery-Antwort je Rolle und Dimension.
export function tally(content: PublishedContent, answers: readonly Answer[]): TallyCell[] {
  const cells: TallyCell[] = [];
  for (const { taskId, optionId } of answers) {
    const task = findTask(content, taskId);
    if (phaseOf(content, task) !== 'discovery') continue;
    cells.push({ role: task.role, dimension: task.dimension, level: findOption(task, optionId).level });
  }
  return cells;
}
