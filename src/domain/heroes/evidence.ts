import type { HeroContent, HeroTask, PublishedContent } from './content.ts';
import { meetsThreshold, roles, type Level, type Phase, type Role } from './ruleset.ts';

// Einstufung, die Ablauf (engine.ts) und Hero Card (card.ts) gemeinsam nutzen. Alle Schwellen laufen ganzzahlig über
// meetsThreshold und kommen aus dem Regelwerk des Inhaltsstands, nicht aus ruleset.ts (AK-16).
type Rules = PublishedContent['ruleset'];

// Antwort der spielenden Person: gewählte Option je Aufgabe.
export type Answer = Readonly<{ taskId: string; optionId: string }>;

// Stufen einer Rolle je Dimension aus Discovery und Exploration; Validation zählt nie hinein (AK-6).
export type Evidence = Readonly<{ interest: Level[]; experience: Level[]; competence: Level[] }>;

export function evidenceByRole(entries: readonly Readonly<{ task: HeroTask; level: Level }>[]): Record<Role, Evidence> {
  const byRole = {} as Record<Role, Evidence>;
  for (const role of roles) byRole[role] = { interest: [], experience: [], competence: [] };
  for (const { task, level } of entries) byRole[task.role][task.dimension].push(level);
  return byRole;
}

// Kandidat (Plan, Regelwerk): Interesse ≥ I oder Discovery- und Exploration-Kompetenz ≥ R.
export function isCandidate(evidence: Evidence, rules: Rules): boolean {
  return meetsThreshold(evidence.interest, rules.I) || meetsThreshold(evidence.competence, rules.R);
}

// R1–R3 für eine Rolle. Validation-Stufen gehen nur in R1 (beantwortet) und R2 (≥ V) ein (AK-6).
export function classify(
  evidence: Evidence,
  validation: readonly Level[],
  rules: Rules,
): 'hero' | 'rising' | undefined {
  if (evidence.competence.length < rules.k || validation.length === 0) return undefined;
  if (meetsThreshold(evidence.competence, rules.H) && meetsThreshold(validation, rules.V)) return 'hero';
  if (meetsThreshold(evidence.interest, rules.I) && meetsThreshold(evidence.competence, rules.R)) return 'rising';
  return undefined;
}

export function findTask(content: HeroContent, taskId: string): HeroTask {
  const task = content.tasks.find((t) => t.id === taskId);
  if (!task) throw new Error(`unbekannte Aufgabe ${taskId}`);
  return task;
}

export function findOption(task: HeroTask, optionId: string): Readonly<{ id: string; level: Level }> {
  const option = task.options.find((o) => o.id === optionId);
  if (!option) throw new Error(`Aufgabe ${task.id}: unbekannte Option ${optionId}`);
  // Das Inhaltsschema begrenzt die Stufe auf 0–3.
  return { id: option.id, level: option.level as Level };
}

export function phaseOf(content: HeroContent, task: HeroTask): Phase {
  const mission = content.missions.find((m) => m.id === task.missionId);
  if (!mission) throw new Error(`Aufgabe ${task.id}: unbekannte Mission ${task.missionId}`);
  return mission.phase;
}

// Kompetenzaufgaben einer Phase in Erzählreihenfolge: nach Mission, darin in Inhaltsreihenfolge.
export function competenceTasks(content: HeroContent, phase: Phase): HeroTask[] {
  return content.missions
    .filter((m) => m.phase === phase)
    .flatMap((m) => content.tasks.filter((t) => t.missionId === m.id && t.dimension === 'competence'));
}
