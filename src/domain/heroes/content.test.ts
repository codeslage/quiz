import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HeroDraft, HeroPublishable, publishIssues as rulesetIssues, type HeroContent } from './content.ts';
import { dimensions, roles, ruleset } from './ruleset.ts';

// AK-3, AK-27, AK-28: Regeln 1–6 aus dem Plan, Fehler mit Pfad und Grund.
const option = (id: string, level: number) => ({ id, text: `Option ${id}`, level });
const options = (taskId: string) => [3, 2, 1, 0].map((l) => option(`${taskId}-o${l}`, l));

function competence(id: string, missionId: string, role: (typeof roles)[number], contextId: string) {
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

// Vollständiger Pilot-Inhalt: 24 Discovery, je Rolle Gegenprobe und Vertiefung, je Rolle ein Validation-Fall.
function validContent(): HeroContent {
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
  };
}

function publishIssues(change: (content: HeroContent) => void): string[] {
  const content = validContent();
  change(content);
  const result = HeroPublishable.safeParse(content);
  return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
}

const taskIndex = (c: HeroContent, id: string) => c.tasks.findIndex((t) => t.id === id);
const removeTask = (c: HeroContent, id: string) => c.tasks.splice(taskIndex(c, id), 1);

describe('HeroPublishable, Regeln 1–3', () => {
  it('nimmt einen vollständigen Pilot-Inhalt mit 48 Aufgaben an', () => {
    expect(validContent().tasks).toHaveLength(ruleset.max);
    expect(publishIssues(() => undefined)).toEqual([]);
  });

  it('Regel 1: verlangt genau eine Discovery-Aufgabe je Rolle und Dimension', () => {
    expect(publishIssues((c) => removeTask(c, 'd-coding-interest'))).toEqual([
      'tasks: Discovery: coding/interest braucht genau eine Aufgabe, hat 0',
    ]);
    const extra = { ...validContent().tasks[0]!, id: 'd-extra', options: options('d-extra') };
    expect(publishIssues((c) => c.tasks.push(extra))).toContain(
      'tasks: Discovery: automation/interest braucht genau eine Aufgabe, hat 2',
    );
  });

  it('Regel 1: lehnt ein Ungleichgewicht einer Rolle ab', () => {
    const issues = publishIssues((c) => (c.tasks[taskIndex(c, 'd-data-experience')]!.role = 'prompt'));
    expect(issues).toContain('tasks: Discovery: data/experience braucht genau eine Aufgabe, hat 0');
    expect(issues).toContain('tasks: Discovery: prompt/experience braucht genau eine Aufgabe, hat 2');
  });

  it('Regel 2: verlangt k minus Discovery-Kompetenz Exploration-Aufgaben', () => {
    expect(publishIssues((c) => removeTask(c, 'e-process-deep'))).toEqual([
      'tasks: Exploration: process braucht 2 Kompetenzaufgaben',
    ]);
  });

  it('Regel 2: verlangt eine Gegenprobe in anderem Kontext', () => {
    expect(publishIssues((c) => (c.tasks[taskIndex(c, 'e-guardian-check')]!.contextId = 'c-a'))).toEqual([
      'tasks: Exploration: guardian braucht eine Gegenprobe in anderem Kontext',
    ]);
  });

  it('Regel 3: verlangt je Rolle eine Validation-Kompetenzaufgabe', () => {
    expect(publishIssues((c) => removeTask(c, 'v-creative'))).toEqual([
      'tasks: Validation: creative braucht eine Kompetenzaufgabe',
    ]);
  });
});

describe('HeroPublishable, Regeln 4–6', () => {
  it('Regel 4: verlangt Kontext, Rückmeldung und eine Option mit Stufe 3 bei Kompetenz', () => {
    const i = 3;
    expect(publishIssues((c) => delete c.tasks[i]!.contextId)).toContain(
      `tasks.${i}.contextId: Kompetenz braucht einen Kontext`,
    );
    expect(publishIssues((c) => delete c.tasks[i]!.feedback)).toEqual([
      `tasks.${i}.feedback: Kompetenz braucht eine Rückmeldung`,
    ]);
    expect(publishIssues((c) => c.tasks[i]!.options.shift())).toEqual([
      `tasks.${i}.options: mindestens eine Option mit Stufe 3`,
    ]);
    expect(publishIssues((c) => (c.tasks[i]!.contextId = 'c-x'))).toContain(
      `tasks.${i}.contextId: unbekannter Kontext`,
    );
  });

  it('Regel 4: verlangt mindestens zwei Optionen und erlaubt Kontext nur bei Kompetenz', () => {
    expect(publishIssues((c) => c.tasks[0]!.options.splice(1))).toEqual(['tasks.0.options: mindestens zwei Optionen']);
    expect(publishIssues((c) => (c.tasks[0]!.contextId = 'c-a'))).toEqual(['tasks.0.contextId: nur bei Kompetenz']);
  });

  it('Regel 5: lehnt Inhalt ab, dessen schlimmster Fall nicht in max passt', () => {
    expect(rulesetIssues(validContent(), { ...ruleset, max: 47 })).toEqual([
      { path: ['tasks'], message: 'schlimmster Fall 48 Aufgaben, erlaubt sind 47' },
    ]);
  });
});

describe('HeroPublishable, Regelwerk und IDs', () => {
  it('prüft immer gegen ruleset.ts, ein mitgeliefertes Regelwerk steuert nichts', () => {
    expect(publishIssues((c) => (c.ruleset = { ...ruleset }))).toEqual([]);
    const lowered = publishIssues((c) => {
      c.tasks = c.tasks.filter((t) => !t.id.endsWith('-deep'));
      c.ruleset = { ...ruleset, k: 1 };
    });
    expect(lowered).toContain('tasks: Exploration: coding braucht 2 Kompetenzaufgaben');
    expect(lowered).toContain('ruleset: weicht vom Regelwerk 1.0.0 ab');
  });

  it('Regel 6: verlangt Texte für alle acht Rollen', () => {
    expect(publishIssues((c) => c.roles.pop())).toEqual(['roles: Texte für ambassador fehlen']);
    expect(publishIssues((c) => (c.roles[1]!.role = 'automation'))).toEqual([
      'roles.1.role: Rolle doppelt',
      'roles: Texte für coding fehlen',
    ]);
  });

  it('Regel 6: lehnt leere Texte ab', () => {
    expect(publishIssues((c) => (c.roles[2]!.offer = ' '))).toEqual(['roles.2.offer: darf nicht leer sein']);
    expect(publishIssues((c) => (c.story.notice = ''))).toEqual(['story.notice: darf nicht leer sein']);
  });

  it('prüft IDs je Art, gleiche ID für Mission und Kontext ist erlaubt', () => {
    expect(publishIssues((c) => (c.contexts[0]!.id = c.missions[0]!.id))).not.toContain('contexts.0.id: ID doppelt');
  });

  it('lehnt doppelte IDs und unbekannte Missionen ab', () => {
    expect(publishIssues((c) => (c.contexts[1]!.id = 'c-a'))).toContain('contexts.1.id: ID doppelt');
    expect(publishIssues((c) => (c.tasks[0]!.missionId = 'm-x'))).toContain('tasks.0.missionId: unbekannte Mission');
  });
});

describe('HeroDraft', () => {
  it('nimmt einen Entwurf mit Lücken an, der nicht veröffentlicht werden kann', () => {
    const draft = { ...validContent(), tasks: [], roles: [] };
    expect(HeroDraft.safeParse(draft).success).toBe(true);
    expect(HeroPublishable.safeParse(draft).success).toBe(false);
  });

  it('lehnt unbekannte Felder und Stufen außerhalb 0–3 ab', () => {
    expect(HeroDraft.safeParse({ ...validContent(), extra: 1 }).success).toBe(false);
    const content = validContent();
    content.tasks[0]!.options[0]!.level = 4;
    expect(HeroDraft.safeParse(content).success).toBe(false);
  });
});

// AK-28, AK-36: Der Demo-Inhalt ist veröffentlichbar und hält die Redaktionsregel aus dem Plan ein
// (Kompetenzfall ≤ 80 Wörter, Option ≤ 20, Rückmeldung ≤ 40).
describe('Demo-Inhalt seed/ai-heroes-demo', () => {
  const demo: unknown = JSON.parse(
    readFileSync(new URL('../../../seed/ai-heroes-demo/content.json', import.meta.url), 'utf8'),
  );
  const words = (text: string) => text.trim().split(/\s+/).length;

  it('besteht HeroPublishable mit 48 Aufgaben', () => {
    const content = HeroPublishable.parse(demo);
    expect(content.tasks).toHaveLength(ruleset.max);
  });

  it('hält die Wortgrenzen der Redaktionsregel ein', () => {
    const tooLong = HeroPublishable.parse(demo).tasks.flatMap((task) => [
      ...(task.dimension === 'competence' && words(task.text) > 80 ? [`${task.id}: Fall`] : []),
      ...task.options.filter((o) => words(o.text) > 20).map((o) => `${o.id}: Option`),
      ...(task.feedback && words(task.feedback.better) + words(task.feedback.reason) > 40
        ? [`${task.id}: Rückmeldung`]
        : []),
    ]);
    expect(tooLong).toEqual([]);
  });
});
