import { z } from 'zod';
import { dimensions, phases, roles, ruleset, type Phase, type Role } from './ruleset.ts';

// Inhalt von AI Heroes als ein Dokument (Plan „Inhalt“). HeroDraft prüft nur Struktur und Grenzen, damit
// halbfertige Entwürfe gespeichert werden können; HeroPublishable verlangt zusätzlich die Regeln 1–6 aus dem Plan
// (AK-3, AK-27, AK-28). Unbekannte Felder werden abgelehnt, nicht entfernt.
const MAX_ID = 64;
const MAX_SHORT = 200;
const MAX_LONG = 5000;
export const MAX_ITEMS = 200;

const id = z
  .string()
  .regex(/^[a-z0-9-]+$/, 'nur Kleinbuchstaben, Ziffern und Bindestriche')
  .max(MAX_ID);
const short = z.string().max(MAX_SHORT);
const long = z.string().max(MAX_LONG);
const level = z.number().int().min(0).max(3);
const fraction = z.strictObject({ num: z.number().int().min(0), den: z.number().int().min(1) });

const Option = z.strictObject({ id, text: long, level });
const Feedback = z.strictObject({ better: long, reason: long });
const Task = z.strictObject({
  id,
  missionId: id,
  role: z.enum(roles),
  dimension: z.enum(dimensions),
  contextId: id.optional(),
  text: long,
  options: z.array(Option).max(MAX_ITEMS),
  feedback: Feedback.optional(),
});
const Mission = z.strictObject({ id, phase: z.enum(phases), title: short, intro: long });
const Context = z.strictObject({ id, name: short });
const RoleText = z.strictObject({ role: z.enum(roles), nextStep: long, offer: long });
const Ruleset = z.strictObject({
  version: short,
  k: z.number().int().min(1),
  H: fraction,
  V: fraction,
  I: fraction,
  R: fraction,
  max: z.number().int().min(1),
});

export const HeroDraft = z.strictObject({
  story: z.strictObject({ title: short, intro: long, notice: long }),
  missions: z.array(Mission).max(MAX_ITEMS),
  contexts: z.array(Context).max(MAX_ITEMS),
  tasks: z.array(Task).max(MAX_ITEMS),
  roles: z.array(RoleText).max(roles.length),
  // Kopie des Regelwerks, wird beim Veröffentlichen gesetzt (Schritt 7).
  ruleset: Ruleset.optional(),
});

export type HeroContent = z.infer<typeof HeroDraft>;
export type HeroTask = HeroContent['tasks'][number];
// Veröffentlichter Inhaltsstand: Das Regelwerk ist gesetzt; Ablauf und Hero Card rechnen nur damit (AK-16).
export type PublishedContent = HeroContent & { ruleset: NonNullable<HeroContent['ruleset']> };
type Path = (string | number)[];
type Issue = { path: Path; message: string };

// Eindeutig je Art: Missionen, Kontexte, Aufgaben und Optionen werden nie verwechselt (Review PR-1a, Befund 5).
function duplicateIds(content: HeroContent): Issue[] {
  const issues: Issue[] = [];
  const unique = (items: { id: string; path: Path }[]) => {
    const seen = new Set<string>();
    for (const { id: value, path } of items) {
      if (seen.has(value)) issues.push({ path, message: 'ID doppelt' });
      seen.add(value);
    }
  };
  unique(content.missions.map((m, i) => ({ id: m.id, path: ['missions', i, 'id'] })));
  unique(content.contexts.map((c, i) => ({ id: c.id, path: ['contexts', i, 'id'] })));
  unique(content.tasks.map((t, i) => ({ id: t.id, path: ['tasks', i, 'id'] })));
  unique(
    content.tasks.flatMap((t, i) => t.options.map((o, j) => ({ id: o.id, path: ['tasks', i, 'options', j, 'id'] }))),
  );
  return issues;
}

function emptyTexts(content: HeroContent): Issue[] {
  const texts: [Path, string][] = [
    ...(['title', 'intro', 'notice'] as const).map((k): [Path, string] => [['story', k], content.story[k]]),
    ...content.missions.flatMap((m, i): [Path, string][] => [
      [['missions', i, 'title'], m.title],
      [['missions', i, 'intro'], m.intro],
    ]),
    ...content.contexts.map((c, i): [Path, string] => [['contexts', i, 'name'], c.name]),
    ...content.tasks.flatMap((t, i): [Path, string][] => [
      [['tasks', i, 'text'], t.text],
      ...t.options.map((o, j): [Path, string] => [['tasks', i, 'options', j, 'text'], o.text]),
      ...(t.feedback
        ? (['better', 'reason'] as const).map((k): [Path, string] => [['tasks', i, 'feedback', k], t.feedback![k]])
        : []),
    ]),
    ...content.roles.flatMap((r, i): [Path, string][] => [
      [['roles', i, 'nextStep'], r.nextStep],
      [['roles', i, 'offer'], r.offer],
    ]),
  ];
  return texts.filter(([, text]) => text.trim() === '').map(([path]) => ({ path, message: 'darf nicht leer sein' }));
}

function taskIssues(task: HeroTask, i: number, missionIds: Set<string>, contextIds: Set<string>): Issue[] {
  const issues: Issue[] = [];
  const at = (...rest: Path): Path => ['tasks', i, ...rest];
  if (!missionIds.has(task.missionId)) issues.push({ path: at('missionId'), message: 'unbekannte Mission' });
  if (task.options.length < 2) issues.push({ path: at('options'), message: 'mindestens zwei Optionen' });
  if (task.dimension !== 'competence') {
    if (task.contextId !== undefined) issues.push({ path: at('contextId'), message: 'nur bei Kompetenz' });
    if (task.feedback !== undefined) issues.push({ path: at('feedback'), message: 'nur bei Kompetenz' });
    return issues;
  }
  if (task.contextId === undefined) issues.push({ path: at('contextId'), message: 'Kompetenz braucht einen Kontext' });
  else if (!contextIds.has(task.contextId)) issues.push({ path: at('contextId'), message: 'unbekannter Kontext' });
  if (task.feedback === undefined) issues.push({ path: at('feedback'), message: 'Kompetenz braucht eine Rückmeldung' });
  if (!task.options.some((o) => o.level === 3)) {
    issues.push({ path: at('options'), message: 'mindestens eine Option mit Stufe 3' });
  }
  return issues;
}

// Regel 4 und gültige Bezüge.
function taskRules(content: HeroContent): Issue[] {
  const missionIds = new Set(content.missions.map((m) => m.id));
  const contextIds = new Set(content.contexts.map((c) => c.id));
  return content.tasks.flatMap((task, i) => taskIssues(task, i, missionIds, contextIds));
}

function tasksOf(content: HeroContent, phase: Phase, role: Role, competenceOnly = false): HeroTask[] {
  const phaseOf = new Map(content.missions.map((m) => [m.id, m.phase]));
  return content.tasks.filter(
    (t) => phaseOf.get(t.missionId) === phase && t.role === role && (!competenceOnly || t.dimension === 'competence'),
  );
}

// Regel 1: Discovery ausgewogen, im Pilot genau eine Aufgabe je Rolle und Dimension.
function discoveryRule(content: HeroContent): Issue[] {
  return roles.flatMap((role) =>
    dimensions.flatMap((dimension) => {
      const count = tasksOf(content, 'discovery', role).filter((t) => t.dimension === dimension).length;
      if (count === 1) return [];
      return [{ path: ['tasks'], message: `Discovery: ${role}/${dimension} braucht genau eine Aufgabe, hat ${count}` }];
    }),
  );
}

type Limits = Readonly<{ k: number; max: number }>;
const explorationNeeded = (limits: Limits, discoveryCompetence: number) => Math.max(1, limits.k - discoveryCompetence);

// Regel 2 (Exploration mit Gegenprobe) und Regel 3 (Validation).
function roleCoverage(content: HeroContent, limits: Limits): Issue[] {
  return roles.flatMap((role) => {
    const issues: Issue[] = [];
    const discovery = tasksOf(content, 'discovery', role, true);
    const exploration = tasksOf(content, 'exploration', role, true);
    const needed = explorationNeeded(limits, discovery.length);
    if (exploration.length < needed) {
      issues.push({ path: ['tasks'], message: `Exploration: ${role} braucht ${needed} Kompetenzaufgaben` });
    }
    const discoveryContexts = new Set(discovery.map((t) => t.contextId));
    if (!exploration.some((t) => !discoveryContexts.has(t.contextId))) {
      issues.push({ path: ['tasks'], message: `Exploration: ${role} braucht eine Gegenprobe in anderem Kontext` });
    }
    if (tasksOf(content, 'validation', role, true).length === 0) {
      issues.push({ path: ['tasks'], message: `Validation: ${role} braucht eine Kompetenzaufgabe` });
    }
    return issues;
  });
}

// Regel 5: Der schlimmste Fall (alle acht Rollen sind Kandidaten) passt in max (R6).
function budgetRule(content: HeroContent, limits: Limits): Issue[] {
  const worstCase = roles.reduce((sum, role) => {
    const discovery = tasksOf(content, 'discovery', role);
    const competence = discovery.filter((t) => t.dimension === 'competence').length;
    const exploration = Math.min(
      tasksOf(content, 'exploration', role, true).length,
      explorationNeeded(limits, competence),
    );
    const validation = Math.min(tasksOf(content, 'validation', role, true).length, 1);
    return sum + discovery.length + exploration + validation;
  }, 0);
  const { max } = limits;
  if (worstCase <= max) return [];
  return [{ path: ['tasks'], message: `schlimmster Fall ${worstCase} Aufgaben, erlaubt sind ${max}` }];
}

// Regel 6: nextStep und offer für alle acht Rollen.
function roleTexts(content: HeroContent): Issue[] {
  const issues: Issue[] = [];
  const seen = new Set<Role>();
  content.roles.forEach((r, i) => {
    if (seen.has(r.role)) issues.push({ path: ['roles', i, 'role'], message: 'Rolle doppelt' });
    seen.add(r.role);
  });
  for (const role of roles) {
    if (!seen.has(role)) issues.push({ path: ['roles'], message: `Texte für ${role} fehlen` });
  }
  return issues;
}

// Ein mitgeliefertes Regelwerk darf die Prüfung nicht steuern: Geprüft wird immer gegen ruleset.ts (Review PR-1a,
// Befund 2). Die Grenzen sind nur als Parameter offen, damit Regel 5 testbar ist.
export function publishIssues(content: HeroContent, limits: Limits = ruleset): Issue[] {
  const issues = [
    ...duplicateIds(content),
    ...taskRules(content),
    ...discoveryRule(content),
    ...roleCoverage(content, limits),
    ...budgetRule(content, limits),
    ...roleTexts(content),
    ...emptyTexts(content),
  ];
  if (content.ruleset && JSON.stringify(content.ruleset) !== JSON.stringify(ruleset)) {
    issues.push({ path: ['ruleset'], message: `weicht vom Regelwerk ${ruleset.version} ab` });
  }
  return issues;
}

export const HeroPublishable = HeroDraft.superRefine((content, ctx) => {
  for (const issue of publishIssues(content)) ctx.addIssue({ code: 'custom', ...issue });
});
