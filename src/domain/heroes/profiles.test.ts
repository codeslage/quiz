import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { HeroPublishable, type HeroTask, type PublishedContent } from './content.ts';
import { heroCard } from './card.ts';
import { nextStep, stepAnswers } from './engine.ts';
import type { Answer } from './evidence.ts';
import { roles, ruleset, type Level, type Role } from './ruleset.ts';

// AK-4, AK-5, AK-6, AK-9, AK-11, AK-12: Referenzprofile P1–P10 aus dem Plan („Beispielpfade“) gegen den Demo-Inhalt.
const level = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const competence = z.strictObject({
  discovery: level,
  // Stufen der Gegenprobe und der Vertiefungen in der Reihenfolge der Antworten; die letzte gilt für weitere.
  exploration: z.array(level).min(1),
  validation: level,
});
const rule = z.strictObject({ interest: level, experience: level, competence });
// "A" ist die Rolle der ersten Interessenfrage, "B" die Rolle danach in der Rotation (P6).
const roleKey = z.enum([...roles, 'A', 'B']);
const expectedCard = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('roles'),
    heroes: z.array(roleKey),
    rising: z.array(roleKey),
  }),
  z.strictObject({ kind: z.literal('open'), interest: z.string() }),
]);
const Profiles = z.strictObject({
  profiles: z.array(
    z.strictObject({
      id: z.string(),
      name: z.string(),
      rest: rule,
      roles: z.partialRecord(
        roleKey,
        rule.partial({ interest: true, experience: true }).required({ competence: true }),
      ),
      expected: z.strictObject({ tasks: z.number(), card: expectedCard }),
    }),
  ),
});
type Profile = z.infer<typeof Profiles>['profiles'][number];

const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
// Wie beim Veröffentlichen: der Demo-Inhalt trägt kein ruleset, es wird aus ruleset.ts kopiert.
const content: PublishedContent = HeroPublishable.parse({
  ...(read('../../../seed/ai-heroes-demo/content.json') as object),
  ruleset: structuredClone(ruleset),
}) as PublishedContent;
const { profiles } = Profiles.parse(read('../../../seed/ai-heroes-demo/reference-profiles.json'));

const phaseOf = (task: HeroTask) => content.missions.find((m) => m.id === task.missionId)!.phase;

function levelFor(profile: Profile, role: Role, task: HeroTask, given: readonly Answer[]): Level {
  const own = profile.roles[role];
  const rule = {
    interest: own?.interest ?? profile.rest.interest,
    experience: own?.experience ?? profile.rest.experience,
    competence: own?.competence ?? profile.rest.competence,
  };
  if (task.dimension !== 'competence') return rule[task.dimension];
  const phase = phaseOf(task);
  if (phase !== 'exploration') return rule.competence[phase];
  const done = given.filter((a) => {
    const t = content.tasks.find((x) => x.id === a.taskId)!;
    return t.role === role && t.dimension === 'competence' && phaseOf(t) === 'exploration';
  }).length;
  const steps = rule.competence.exploration;
  return steps[Math.min(done, steps.length - 1)]!;
}

// Spielt ein Profil bis zum Ende; die Antwortregel wählt je Aufgabe die Option mit der verlangten Stufe.
function play(profile: Profile, rotation: number, resolved: Profile): Answer[] {
  const answers: Answer[] = [];
  for (let step = nextStep(content, rotation, []); step.kind === 'task';) {
    const { task } = step;
    const wanted = levelFor(resolved, task.role, task, answers);
    const option = task.options.find((o) => o.level === wanted);
    if (!option) throw new Error(`${profile.id}: ${task.id} hat keine Option mit Stufe ${wanted}`);
    answers.push({ taskId: task.id, optionId: option.id });
    if (answers.length > ruleset.max) throw new Error(`${profile.id}: mehr als ${ruleset.max} Aufgaben`);
    step = nextStep(content, rotation, stepAnswers(content, answers));
  }
  return answers;
}

// Ersetzt A und B durch die Rollen, die in dieser Rotation zuerst gefragt werden.
function resolve(profile: Profile, rotation: number): { profile: Profile; names: Record<string, Role> } {
  const first = nextStep(content, rotation, []);
  if (first.kind !== 'task' || first.task.dimension !== 'interest')
    throw new Error('erste Aufgabe ist keine Interessenfrage');
  const a = first.task.role;
  const b = roles[(roles.indexOf(a) + 1) % roles.length]!;
  const names: Record<string, Role> = { A: a, B: b };
  const swap = <T extends string>(key: T) => (names[key] ?? key) as Role;
  const resolvedRoles = Object.fromEntries(Object.entries(profile.roles).map(([key, rule]) => [swap(key), rule]));
  return { profile: { ...profile, roles: resolvedRoles }, names };
}

describe.each(profiles)('Referenzprofil $id $name', (profile) => {
  it.each(roles.map((_, rotation) => rotation))('Rotation %i: Aufgabenzahl und Hero Card', (rotation) => {
    const { profile: resolved, names } = resolve(profile, rotation);
    const answers = play(profile, rotation, resolved);
    const card = heroCard(content, answers, '1');
    const expected = profile.expected.card;
    expect(answers).toHaveLength(profile.expected.tasks);
    if (expected.kind === 'open') {
      expect(card.profile.kind).toBe('open');
      const interests = card.profile.kind === 'open' ? card.profile.interests : [];
      expect(interests.map((i) => i.interest)).toEqual(roles.map(() => expected.interest));
      return;
    }
    const sorted = (list: readonly string[]) => list.map((r) => names[r] ?? r).sort();
    const shown = card.profile.kind === 'roles' ? card.profile.roles : [];
    expect(card.profile.kind).toBe(shown.length > 0 ? 'roles' : 'open');
    expect(
      shown
        .filter((r) => r.competence === 'bestätigt')
        .map((r) => r.role)
        .sort(),
    ).toEqual(sorted(expected.heroes));
    expect(
      shown
        .filter((r) => r.competence === 'im Aufbau')
        .map((r) => r.role)
        .sort(),
    ).toEqual(sorted(expected.rising));
  });
});
