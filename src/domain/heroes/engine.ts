import type { HeroContent, HeroTask, PublishedContent } from './content.ts';
import {
  competenceTasks,
  evidenceByRole,
  findOption,
  findTask,
  isCandidate,
  phaseOf,
  type Answer,
  type Evidence,
} from './evidence.ts';
import { roles, type Level, type Role } from './ruleset.ts';

// Ablauf nach Plan („Ablauf“): Discovery, Gegenproben, Vertiefung, Validation, Ende. Validation-Antworten kennt der
// Ablauf nur als beantwortet, der Typ hat dafür keine Stufe (AK-6).
export type StepAnswer =
  | Readonly<{ phase: 'discovery' | 'exploration'; taskId: string; level: Level }>
  | Readonly<{ phase: 'validation'; taskId: string }>;

export type Step = Readonly<{ kind: 'task'; task: HeroTask }> | Readonly<{ kind: 'end' }>;

const end: Step = { kind: 'end' };

// Wandelt Antworten in die Sicht des Ablaufs; die Stufe einer Validation-Antwort fällt dabei weg.
export function stepAnswers(content: HeroContent, answers: readonly Answer[]): StepAnswer[] {
  return answers.map(({ taskId, optionId }) => {
    const task = findTask(content, taskId);
    const option = findOption(task, optionId);
    const phase = phaseOf(content, task);
    return phase === 'validation' ? { phase, taskId } : { phase, taskId, level: option.level };
  });
}

const rotate = <T>(list: readonly T[], shift: number): T[] => list.map((_, i) => list[(i + shift) % list.length]!);

// Discovery: in Mission m nach Rollenreihenfolge, zusätzlich um m verschoben; je Rolle in Inhaltsreihenfolge (AK-3).
function discoveryTasks(content: HeroContent, order: readonly Role[]): HeroTask[] {
  return content.missions
    .filter((m) => m.phase === 'discovery')
    .flatMap((mission, m) => {
      const shifted = rotate(order, m);
      const rank = (task: HeroTask) => shifted.indexOf(task.role);
      return content.tasks.filter((t) => t.missionId === mission.id).sort((a, b) => rank(a) - rank(b));
    });
}

// Gegenprobe je Rolle: erste Exploration-Kompetenzaufgabe in einem anderen Kontext als ihre Discovery (AK-4).
function crossChecks(content: HeroContent, order: readonly Role[]): HeroTask[] {
  const discovery = competenceTasks(content, 'discovery');
  const exploration = competenceTasks(content, 'exploration');
  return order.flatMap((role) => {
    const contexts = new Set(discovery.filter((t) => t.role === role).map((t) => t.contextId));
    const check = exploration.find((t) => t.role === role && !contexts.has(t.contextId));
    return check ? [check] : [];
  });
}

type State = Readonly<{
  content: PublishedContent;
  order: readonly Role[];
  answered: ReadonlySet<string>;
  evidence: Record<Role, Evidence>;
}>;

// Vertiefung: Kandidaten mit weniger als k Kompetenzaufgaben, nach jeder Antwort neu geprüft (AK-4).
function deepening({ content, order, answered, evidence }: State): HeroTask | undefined {
  const exploration = competenceTasks(content, 'exploration');
  const open = order.filter(
    (role) => isCandidate(evidence[role], content.ruleset) && evidence[role].competence.length < content.ruleset.k,
  );
  return open
    .map((role) => exploration.find((t) => t.role === role && !answered.has(t.id)))
    .find((task) => task !== undefined);
}

// Validation: je Kandidat die erste Validation-Aufgabe; hängt nie von Validation-Antworten ab (AK-6).
function validationTasks({ content, order, evidence }: State): HeroTask[] {
  const validation = competenceTasks(content, 'validation');
  return order
    .filter((role) => isCandidate(evidence[role], content.ruleset))
    .flatMap((role) => validation.filter((t) => t.role === role).slice(0, 1));
}

function evidenceOf(content: HeroContent, answers: readonly StepAnswer[]): Record<Role, Evidence> {
  const scored = answers.flatMap((answer) => {
    const task = findTask(content, answer.taskId);
    const phase = phaseOf(content, task);
    if (phase !== answer.phase) throw new Error(`Aufgabe ${task.id}: Phase ${answer.phase} statt ${phase}`);
    return answer.phase === 'validation' ? [] : [{ task, level: answer.level }];
  });
  return evidenceByRole(scored);
}

// Nächste Aufgabe oder Ende (R6): wenn nichts mehr offen ist, spätestens nach max Antworten.
export function nextStep(content: PublishedContent, rotation: number, answers: readonly StepAnswer[]): Step {
  if (!Number.isInteger(rotation) || rotation < 0 || rotation >= roles.length) {
    throw new RangeError(`Rotation ${rotation} liegt nicht in 0–${roles.length - 1}`);
  }
  // Antworten zuerst prüfen, damit auch am Ende ungültige abgelehnt werden (Review T-06, Befund 3).
  const evidence = evidenceOf(content, answers);
  if (answers.length >= content.ruleset.max) return end;
  const answered = new Set(answers.map((a) => a.taskId));
  const state: State = { content, order: rotate(roles, rotation), answered, evidence };
  const open = (tasks: HeroTask[]) => tasks.find((t) => !answered.has(t.id));
  const task =
    open(discoveryTasks(content, state.order)) ??
    open(crossChecks(content, state.order)) ??
    deepening(state) ??
    open(validationTasks(state));
  return task ? { kind: 'task', task } : end;
}
