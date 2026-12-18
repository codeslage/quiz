import type { HeroTask, PublishedContent } from './content.ts';
import { nextStep, stepAnswers } from './engine.ts';
import type { Answer } from './evidence.ts';
import { dimensions, roles, ruleset, type Level, type Role } from './ruleset.ts';

// Optionen mit den Stufen 3 bis 0; die ID endet auf die Stufe: <Aufgabe>-o3 … <Aufgabe>-o0.
export const options = (taskId: string) =>
  [3, 2, 1, 0].map((level) => ({ id: `${taskId}-o${level}`, text: `Option ${taskId}-o${level}`, level }));

function competence(id: string, missionId: string, role: Role, contextId: string) {
  return {
    id,
    missionId,
    role,
    dimension: 'competence' as const,
    contextId,
    text: `Aufgabe ${id}`,
    options: options(id),
    feedback: { better: 'So geht es besser', reason: 'Darum' },
  };
}

// Vollständiger Pilot-Inhalt für Unit-Tests (8 Rollen × 6 Aufgaben): 24 Discovery, je Rolle Gegenprobe (Kontext c-b)
// und Vertiefung (c-a), je Rolle ein Validation-Fall. Aufgaben-IDs: d-<rolle>-<dimension>, e-<rolle>-check,
// e-<rolle>-deep, v-<rolle>.
export function testContent(): PublishedContent {
  const tasks = roles.flatMap((role) => [
    ...dimensions
      .filter((d) => d !== 'competence')
      .map((dimension) => ({
        id: `d-${role}-${dimension}`,
        missionId: 'm-discovery',
        role,
        dimension,
        text: `Frage ${role} ${dimension}`,
        options: options(`d-${role}-${dimension}`),
      })),
    competence(`d-${role}-competence`, 'm-discovery', role, 'c-a'),
    competence(`e-${role}-check`, 'm-exploration', role, 'c-b'),
    competence(`e-${role}-deep`, 'm-exploration', role, 'c-a'),
    competence(`v-${role}`, 'm-validation', role, 'c-b'),
  ]);
  return {
    story: { title: 'Titel', intro: 'Einleitung', notice: 'Hinweis' },
    missions: (['discovery', 'exploration', 'validation'] as const).map((phase) => ({
      id: `m-${phase}`,
      phase,
      title: `Mission ${phase}`,
      intro: 'Los geht es',
    })),
    contexts: [
      { id: 'c-a', name: 'Kundenanfrage' },
      { id: 'c-b', name: 'Monatsabschluss' },
    ],
    tasks,
    roles: roles.map((role) => ({ role, nextStep: `Nächster Schritt ${role}`, offer: `Angebot ${role}` })),
    ruleset: structuredClone(ruleset),
  };
}

export const answer = (taskId: string, level: Level): Answer => ({ taskId, optionId: `${taskId}-o${level}` });

// Antwortregel eines gespielten Profils: Stufe je gestellter Aufgabe.
export type AnswerRule = (task: HeroTask) => Level;

// Spielt einen Durchgang mit nextStep bis zum Ende und liefert die gestellten Aufgaben und die Antworten.
export function play(content: PublishedContent, rotation: number, rule: AnswerRule) {
  const tasks: HeroTask[] = [];
  const answers: Answer[] = [];
  let step = nextStep(content, rotation, []);
  while (step.kind === 'task') {
    tasks.push(step.task);
    answers.push(answer(step.task.id, rule(step.task)));
    step = nextStep(content, rotation, stepAnswers(content, answers));
  }
  return { tasks, answers };
}
