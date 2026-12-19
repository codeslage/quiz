import type { HeroTask, PublishedContent } from './content.ts';
import { classify, evidenceByRole, findOption, findTask, phaseOf, type Answer, type Evidence } from './evidence.ts';
import { roles, type Level, type Role } from './ruleset.ts';

// Hero Card nach R1–R5 (Plan „Hero Card“). Sie enthält nur Wörter, keinen Gesamtwert, keine Stufen und keine Punkte
// (AK-10); dieselben Antworten ergeben unabhängig von der Reihenfolge dieselbe Card (AK-16).
// Wörter je Stufe, Index = Stufe (Plan „Inhalt“, Zwischenstufen wie im Demo-Inhalt).
const interestWords = ['eher nicht', 'eher weniger', 'gern', 'sehr gern'] as const;
const experienceWords = ['noch nie', 'ein- oder zweimal', 'ab und zu', 'regelmäßig'] as const;
const competenceWords = { hero: 'bestätigt', rising: 'im Aufbau' } as const;

type CardRole = Readonly<{
  role: Role;
  competence: (typeof competenceWords)[keyof typeof competenceWords];
  experience: (typeof experienceWords)[number];
  interest: (typeof interestWords)[number];
  nextStep: string;
  offer: string;
}>;

// Offenes Profil („noch nicht genug Hinweise“, R5): Interesse und Angebot je Rolle (AK-13).
type OpenInterest = Readonly<{ role: Role; interest: (typeof interestWords)[number]; offer: string }>;

export type HeroCard = Readonly<{
  contentVersion: string;
  rulesetVersion: string;
  notice: 'Orientierung, keine Beurteilung';
  profile:
    | Readonly<{ kind: 'roles'; roles: readonly CardRole[] }>
    | Readonly<{ kind: 'open'; interests: readonly OpenInterest[] }>;
}>;

// Wort zum abgerundeten Mittel der Stufen; im Pilot gibt es je Rolle genau eine Interessen- und Erfahrungsaufgabe.
function word<T>(words: readonly [T, T, T, T], levels: readonly Level[], role: Role): T {
  if (levels.length === 0) throw new Error(`Rolle ${role}: Discovery-Antwort fehlt`);
  const sum = levels.reduce<number>((acc, level) => acc + level, 0);
  return words[Math.floor(sum / levels.length) as Level];
}

function roleText(content: PublishedContent, role: Role) {
  const text = content.roles.find((r) => r.role === role);
  if (!text) throw new Error(`Rolle ${role}: Texte fehlen`);
  return text;
}

// Stufen je Rolle, getrennt nach Discovery/Exploration und Validation; jede Aufgabe zählt höchstens einmal.
function collect(content: PublishedContent, answers: readonly Answer[]) {
  const seen = new Set<string>();
  const scored: { task: HeroTask; level: Level }[] = [];
  const validation: typeof scored = [];
  for (const { taskId, optionId } of answers) {
    if (seen.has(taskId)) throw new Error(`Aufgabe ${taskId}: doppelt beantwortet`);
    seen.add(taskId);
    const task = findTask(content, taskId);
    const entry = { task, level: findOption(task, optionId).level };
    (phaseOf(content, task) === 'validation' ? validation : scored).push(entry);
  }
  return { evidence: evidenceByRole(scored), validation: evidenceByRole(validation) };
}

function cardRole(content: PublishedContent, role: Role, kind: 'hero' | 'rising', evidence: Evidence): CardRole {
  return {
    role,
    competence: competenceWords[kind],
    experience: word(experienceWords, evidence.experience, role),
    interest: word(interestWords, evidence.interest, role),
    nextStep: roleText(content, role).nextStep,
    offer: roleText(content, role).offer,
  };
}

// contentVersion: Bezeichnung des Inhaltsstands, die der Aufrufer aus der Datenbank kennt (nicht Teil des Inhalts).
export function heroCard(content: PublishedContent, answers: readonly Answer[], contentVersion: string): HeroCard {
  const { evidence, validation } = collect(content, answers);
  // Fehlt für eine Rolle eine Discovery-Antwort zu Interesse oder Erfahrung, wird die Card abgelehnt, egal welches
  // Profil sie hat (Review T-06, Befund 4).
  for (const role of roles) {
    word(interestWords, evidence[role].interest, role);
    word(experienceWords, evidence[role].experience, role);
  }
  const shown = roles.flatMap((role) => {
    const kind = classify(evidence[role], validation[role].competence, content.ruleset);
    return kind ? [cardRole(content, role, kind, evidence[role])] : [];
  });
  const interests = roles.map((role) => ({
    role,
    interest: word(interestWords, evidence[role].interest, role),
    offer: roleText(content, role).offer,
  }));
  return {
    contentVersion,
    rulesetVersion: content.ruleset.version,
    notice: 'Orientierung, keine Beurteilung',
    profile: shown.length > 0 ? { kind: 'roles', roles: shown } : { kind: 'open', interests },
  };
}
