import { describe, expect, it } from 'vitest';
import type { HeroTask, PublishedContent } from './content.ts';
import { nextStep, stepAnswers, type StepAnswer } from './engine.ts';
import { roles, type Level, type Role } from './ruleset.ts';
import { answer, options, play, testContent, type AnswerRule } from './test-content.ts';

const rotations = roles.map((_, r) => r);
const phaseOf = (task: HeroTask) => task.missionId.replace('m-', '');
const ids = (tasks: HeroTask[]) => tasks.map((t) => t.id);
const zero: AnswerRule = () => 0;
const three: AnswerRule = () => 3;

// Profil: Kompetenzstufen einer Rolle in der Reihenfolge der gestellten Kompetenzaufgaben, sonst überall 0.
function profile(role: Role, competence: Level[], interest: Level = 0): AnswerRule {
  let next = 0;
  return (task) => {
    if (task.role !== role) return 0;
    if (task.dimension === 'interest') return interest;
    return task.dimension === 'competence' ? (competence[next++] ?? 0) : 0;
  };
}

describe('nextStep: Discovery (AK-3)', () => {
  it('stellt in allen acht Rotationen dieselben 24 Discovery-Aufgaben, die erste Rolle wechselt', () => {
    const content = testContent();
    const discovery = ids(content.tasks.filter((t) => t.missionId === 'm-discovery')).sort();
    const firstRoles = rotations.map((r) => {
      const { tasks } = play(content, r, zero);
      expect(ids(tasks.slice(0, 24)).sort()).toEqual(discovery);
      return tasks[0]!.role;
    });
    expect(firstRoles).toEqual(roles);
  });

  it('hält die Aufgaben einer Rolle in Inhaltsreihenfolge zusammen', () => {
    const { tasks } = play(testContent(), 2, zero);
    expect(ids(tasks.slice(0, 3))).toEqual(['d-process-interest', 'd-process-experience', 'd-process-competence']);
  });

  it('verschiebt die Rollenreihenfolge je Discovery-Mission zusätzlich um deren Index', () => {
    const content = testContent();
    content.missions.splice(1, 0, { id: 'm-discovery-2', phase: 'discovery', title: 'Zweite', intro: 'Weiter' });
    for (const task of content.tasks) if (task.id.endsWith('-competence')) task.missionId = 'm-discovery-2';
    const { tasks } = play(content, 0, zero);
    expect(tasks[0]!.id).toBe('d-automation-interest');
    expect(tasks[16]!.id).toBe('d-coding-competence');
    expect(tasks[23]!.id).toBe('d-automation-competence');
  });
});

describe('nextStep: Gegenproben und Vertiefung (AK-4)', () => {
  it('gibt jeder Rolle in Rollenreihenfolge eine Gegenprobe in anderem Kontext, auch ohne Hinweise', () => {
    const content = testContent();
    const { tasks } = play(content, 3, zero);
    expect(tasks).toHaveLength(32);
    const checks = tasks.slice(24);
    expect(checks.map((t) => t.role)).toEqual([...roles.slice(3), ...roles.slice(0, 3)]);
    expect(checks.every((t) => phaseOf(t) === 'exploration' && t.contextId === 'c-b')).toBe(true);
  });

  it('nimmt die erste Exploration-Aufgabe, deren Kontext von der Discovery abweicht', () => {
    const content = testContent();
    content.tasks.sort((a, b) => Number(b.id.endsWith('-deep')) - Number(a.id.endsWith('-deep')));
    const { tasks } = play(content, 0, zero);
    expect(ids(tasks.slice(24, 26))).toEqual(['e-automation-check', 'e-coding-check']);
  });

  it('vertieft nur Kandidaten, abhängig von den Antworten', () => {
    const content = testContent();
    const late = play(content, 0, profile('automation', [1, 3, 3])).tasks;
    expect(ids(late.slice(32))).toEqual(['e-automation-deep', 'v-automation']);
    const weak = play(content, 0, profile('automation', [1, 0])).tasks;
    expect(weak).toHaveLength(32);
    const interested = play(content, 0, profile('automation', [0, 0], 2)).tasks;
    expect(ids(interested.slice(32))).toEqual(['e-automation-deep', 'v-automation']);
  });

  it('prüft nach jeder Vertiefung neu, ob die Rolle Kandidat bleibt', () => {
    const content = testContent();
    content.ruleset.k = 4;
    const extra = { ...content.tasks.find((t) => t.id === 'e-coding-deep')!, id: 'e-coding-deep-2' };
    content.tasks.push({ ...extra, options: options(extra.id) });
    expect(ids(play(content, 0, profile('coding', [2, 1, 3])).tasks.slice(32))).toEqual([
      'e-coding-deep',
      'e-coding-deep-2',
      'v-coding',
    ]);
    expect(ids(play(content, 0, profile('coding', [2, 1, 0])).tasks.slice(32))).toEqual(['e-coding-deep']);
  });
});

describe('nextStep: Validation (AK-6) und Ende (AK-9)', () => {
  it('stellt Validation-Fälle nur Kandidaten und nur nach Discovery und Exploration', () => {
    const { tasks } = play(testContent(), 5, three);
    expect(tasks).toHaveLength(48);
    const validation = tasks.slice(40);
    expect(validation.every((t) => phaseOf(t) === 'validation')).toBe(true);
    const earlier = new Set(ids(tasks.slice(0, 40)));
    expect(validation.some((t) => earlier.has(t.id))).toBe(false);
    expect(validation.map((t) => t.role)).toEqual([...roles.slice(5), ...roles.slice(0, 5)]);
  });

  it('ergibt mit anderen Validation-Stufen dieselbe Aufgabenfolge', () => {
    const content = testContent();
    const sequences = ([0, 1, 2, 3] as const).map((v) =>
      ids(play(content, 1, (task) => (phaseOf(task) === 'validation' ? v : 2)).tasks),
    );
    expect(new Set(sequences.map((s) => s.join())).size).toBe(1);
    expect(sequences[0]).toHaveLength(48);
  });

  it('nimmt Validation-Antworten nur ohne Stufe an', () => {
    const content = testContent();
    const scored = stepAnswers(content, [answer('d-coding-interest', 3), answer('v-coding', 3)]);
    expect(scored).toEqual([
      { phase: 'discovery', taskId: 'd-coding-interest', level: 3 },
      { phase: 'validation', taskId: 'v-coding' },
    ]);
    // @ts-expect-error Eine Validation-Antwort hat im Typ keine Stufe (AK-6).
    const withLevel: StepAnswer = { phase: 'validation', taskId: 'v-coding', level: 3 };
    expect(withLevel.taskId).toBe('v-coding');
  });

  it('endet spätestens nach max Aufgaben aus dem Regelwerk des Inhaltsstands', () => {
    const content = testContent();
    content.ruleset.max = 40;
    expect(play(content, 0, three).tasks).toHaveLength(40);
  });
});

// Kleiner Zufallsgenerator mit festem Seed (mulberry32), damit der Eigenschaftstest reproduzierbar bleibt.
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

describe('nextStep: Eigenschaften', () => {
  it('keine Folge über max, keine Aufgabe doppelt, mindestens 32 Aufgaben (fester Seed)', () => {
    const content = testContent();
    const next = random(20261218);
    const lengths = new Set<number>();
    for (let run = 0; run < 500; run++) {
      const { tasks } = play(content, Math.floor(next() * 8), () => Math.floor(next() * 4) as Level);
      expect(tasks.length).toBeLessThanOrEqual(content.ruleset.max);
      expect(tasks.length).toBeGreaterThanOrEqual(32);
      expect(new Set(ids(tasks)).size).toBe(tasks.length);
      lengths.add(tasks.length);
    }
    expect(lengths.size).toBeGreaterThan(1);
  });
});

describe('nextStep: ungültige Eingaben', () => {
  const content: PublishedContent = testContent();

  it('lehnt Rotationen außerhalb 0–7 ab', () => {
    expect(() => nextStep(content, 8, [])).toThrow(RangeError);
    expect(() => nextStep(content, 1.5, [])).toThrow(RangeError);
  });

  it('lehnt unbekannte Aufgaben, Optionen und eine falsche Phase ab', () => {
    expect(() => stepAnswers(content, [answer('x', 1)])).toThrow('unbekannte Aufgabe x');
    expect(() => stepAnswers(content, [{ taskId: 'v-coding', optionId: 'x' }])).toThrow('unbekannte Option x');
    const wrong: StepAnswer = { phase: 'discovery', taskId: 'v-coding', level: 3 };
    expect(() => nextStep(content, 0, [wrong])).toThrow('Phase');
    const unknown: StepAnswer = { phase: 'discovery', taskId: 'nope', level: 0 };
    expect(() =>
      nextStep(
        content,
        0,
        Array.from({ length: content.ruleset.max }, () => unknown),
      ),
    ).toThrow('unbekannte Aufgabe nope');
  });
});
