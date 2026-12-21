import { describe, expect, it } from 'vitest';
import { heroCard, type HeroCard } from './card.ts';
import type { HeroTask } from './content.ts';
import type { Answer } from './evidence.ts';
import { roles, type Level, type Role } from './ruleset.ts';
import { answer, play, testContent } from './test-content.ts';

type Levels = Readonly<{
  interest: Level;
  experience: Level;
  competence: readonly Level[];
  validation?: Level | undefined;
}>;

// Antworten eines vollständigen Durchgangs (alle 48 Aufgaben); nicht genannte Rollen antworten überall 0.
function answers(profiles: Partial<Record<Role, Levels>>): Answer[] {
  return testContent().tasks.map((task) => answer(task.id, levelFor(task, profiles[task.role])));
}

function levelFor(task: HeroTask, levels: Levels | undefined): Level {
  if (!levels) return 0;
  if (task.dimension !== 'competence') return levels[task.dimension];
  if (task.missionId === 'm-validation') return levels.validation ?? 0;
  const index = ['-competence', '-check', '-deep'].findIndex((suffix) => task.id.endsWith(suffix));
  return levels.competence[index] ?? 0;
}

const card = (list: Answer[], content = testContent()) => heroCard(content, list, '7');
const shown = (result: HeroCard) => (result.profile.kind === 'roles' ? result.profile.roles : []);
const coding = { interest: 3, experience: 2, competence: [3, 3, 3], validation: 3 } as const satisfies Levels;

// Sucht rekursiv nach Zahlen in der Card: Es gibt keinen Gesamtwert, keine Stufen und keine Punkte (AK-10).
const numbers = (value: unknown): unknown[] =>
  typeof value === 'number' ? [value] : typeof value === 'object' && value ? Object.values(value).flatMap(numbers) : [];

describe('heroCard: Felder (AK-10, AK-14)', () => {
  it('zeigt je Rolle Kompetenz, Erfahrung und Interesse getrennt als Wort, ohne Zahlen', () => {
    const result = card(answers({ coding }));
    expect(result).toEqual({
      contentVersion: '7',
      rulesetVersion: '1.0.0',
      notice: 'Orientierung, keine Beurteilung',
      profile: {
        kind: 'roles',
        roles: [
          {
            role: 'coding',
            competence: 'bestätigt',
            experience: 'ab und zu',
            interest: 'sehr gern',
            nextStep: 'Nächster Schritt coding',
            offer: 'Angebot coding',
          },
        ],
      },
    });
    expect(numbers(result)).toEqual([]);
  });

  it('zeigt mehrere Rollen gleichrangig in Grundreihenfolge (R4)', () => {
    const prompt = { interest: 3, experience: 0, competence: [2, 2, 1], validation: 0 } as const;
    const result = card(answers({ prompt, data: coding, coding }));
    expect(shown(result).map((r) => [r.role, r.competence])).toEqual([
      ['coding', 'bestätigt'],
      ['prompt', 'im Aufbau'],
      ['data', 'bestätigt'],
    ]);
  });
});

describe('heroCard: Regeln R1–R5 (AK-6, AK-12, AK-13)', () => {
  it('Erfahrung und Interesse 3 bei Kompetenz 0 ergeben keinen Hero', () => {
    const all = Object.fromEntries(
      roles.map((role) => [role, { interest: 3, experience: 3, competence: [0, 0, 0], validation: 0 }]),
    );
    expect(card(answers(all)).profile.kind).toBe('open');
  });

  it('zeigt das offene Profil mit den Interessen und Angeboten aller acht Rollen (P5)', () => {
    const all = Object.fromEntries(
      roles.map((role) => [role, { interest: 1, experience: 1, competence: [1, 1, 1], validation: 1 }]),
    );
    expect(card(answers(all)).profile).toEqual({
      kind: 'open',
      interests: roles.map((role) => ({ role, interest: 'eher weniger', offer: `Angebot ${role}` })),
    });
  });

  it('Validation entscheidet nur über Evidenz (R1) und Hero (R2), nicht über Rising Hero', () => {
    const level = (validation?: Level) => shown(card(answers({ coding: { ...coding, validation } })))[0]?.competence;
    expect(level(3)).toBe('bestätigt');
    expect(level(1)).toBe('im Aufbau');
    const without = answers({ coding }).filter((a) => a.taskId !== 'v-coding');
    expect(card(without).profile.kind).toBe('open');
    const rising = (validation: Level) => card(answers({ coding: { ...coding, competence: [2, 2, 1], validation } }));
    expect(rising(0)).toEqual(rising(3));
  });

  it('vergibt ohne k Kompetenzaufgaben keine Rolle (R1, R5)', () => {
    const list = answers({ coding }).filter((a) => a.taskId !== 'e-coding-deep');
    expect(card(list).profile.kind).toBe('open');
  });
});

describe('heroCard: gleiche Antworten, gleiche Card (AK-16)', () => {
  it('hängt nicht von Reihenfolge oder Rotation ab', () => {
    const content = testContent();
    const rule = (task: HeroTask): Level => (task.role === 'data' || task.dimension !== 'competence' ? 3 : 1);
    const cards = roles.map((_, r) => card(play(content, r, rule).answers, content));
    expect(cards.every((c) => JSON.stringify(c) === JSON.stringify(cards[0]))).toBe(true);
    const list = answers({ coding });
    expect(card([...list].reverse())).toEqual(card(list));
  });

  it('nimmt Regelwerk und Version aus dem Inhaltsstand, nicht aus dem Code', () => {
    const content = testContent();
    content.ruleset = { ...content.ruleset, version: '9.9.9', H: { num: 2, den: 3 } };
    const list = answers({ coding: { ...coding, competence: [2, 2, 2] } });
    expect(shown(card(list))[0]?.competence).toBe('im Aufbau');
    const result = card(list, content);
    expect(result.rulesetVersion).toBe('9.9.9');
    expect(shown(result)[0]?.competence).toBe('bestätigt');
  });

  it('lehnt doppelte Antworten, unbekannte Optionen und fehlende Discovery-Antworten ab', () => {
    const list = answers({ coding });
    expect(() => card([...list, list[0]!])).toThrow('doppelt');
    expect(() => card([{ taskId: 'v-coding', optionId: 'x' }])).toThrow('unbekannte Option x');
    expect(() => card(list.filter((a) => a.taskId !== 'd-data-interest'))).toThrow('data');
    expect(() => card(list.filter((a) => a.taskId !== 'd-data-experience'))).toThrow('data');
  });
});
