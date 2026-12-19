import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../../db/client.ts';
import { heroContentVersions, heroGroups } from '../../db/schema.ts';
import { heroCard, type HeroCard } from '../../domain/heroes/card.ts';
import { HeroDraft, type HeroContent, type HeroTask, type PublishedContent } from '../../domain/heroes/content.ts';
import { nextStep, stepAnswers, type Step, type StepAnswer } from '../../domain/heroes/engine.ts';
import type { Answer } from '../../domain/heroes/evidence.ts';
import { StepRequest } from '../../domain/heroes/requests.ts';
import { tally } from '../../domain/heroes/tally.ts';
import { finish, type FinishContext } from './finish.ts';
import { log } from '../log.ts';

// Ein Schritt des Spiels (Plan „Endpunkte und Seiten“, ADR 0006): Der Server rechnet den Ablauf aus den gesendeten
// Antworten von vorn nach und liefert die nächste Aufgabe oder die Hero Card. Die Antwort enthält nur Anzeigetexte,
// nie Rolle, Phase, Dimension oder Stufe (AK-7). Nur aggregierte Zähler beim Abschluss, kein Protokoll bei Erfolg (ADR 0008).
type Feedback = NonNullable<HeroTask['feedback']>;
type StepBody =
  | {
      kind: 'task';
      mission: { title: string; intro: string };
      task: { id: string; text: string; options: { id: string; text: string }[] };
      feedback?: Feedback;
    }
  | { kind: 'card'; card: HeroCard; feedback?: Feedback };

type StepOutcome = { status: 200; body: StepBody } | { status: 400 | 404 | 429; body: { error: string } };

const INVALID = 'Ungültige Anfrage.';

function reject(status: 400 | 404 | 429, reason: string, error = INVALID): StepOutcome {
  // Nur Grund und Art des Wegs, ohne Code, Antworten oder IP (ADR 0008).
  log.info('heroes request rejected', { route: 'step', reason, status });
  return { status, body: { error } };
}

// Inhaltsstand einer offenen Gruppe. Geprüft wird nur die Struktur: Ein älterer Inhaltsstand bleibt bei seinem
// Regelwerk (ADR 0006), auch wenn ruleset.ts inzwischen weiter ist.
async function openGroupContent(db: Db, code: string) {
  const [row] = await db.orm
    .select({ id: heroGroups.id, content: heroContentVersions.content, number: heroContentVersions.number })
    .from(heroGroups)
    .innerJoin(heroContentVersions, eq(heroContentVersions.id, heroGroups.contentVersionId))
    .where(and(eq(heroGroups.playCode, code), isNull(heroGroups.closedAt)));
  if (!row) return undefined;
  const content = HeroDraft.parse(row.content);
  if (!content.ruleset) throw new Error(`Inhaltsstand ${row.number} ohne Regelwerk`);
  return { id: row.id, content: { ...content, ruleset: content.ruleset }, version: String(row.number) };
}

// Startseite `/heroes/<code>` (AK-1): Story einer offenen Gruppe. Ungültig, unbekannt oder geschlossen ergibt
// dasselbe undefined und damit dieselbe 404.
export async function playStory(db: Db, code: string): Promise<HeroContent['story'] | undefined> {
  if (!StepRequest.shape.code.safeParse(code).success) return undefined;
  return (await openGroupContent(db, code))?.content.story;
}

type Replay = { ok: true; step: Step; last: HeroTask | undefined } | { ok: false; reason: string };

// Spielt die Antworten Schritt für Schritt nach: Jede muss zur Aufgabe gehören, die der Ablauf an dieser Stelle
// gestellt hätte, und eine ihrer Optionen wählen (Review T-06, Befund 3: nextStep allein reicht dafür nicht).
function replay(content: PublishedContent, rotation: number, answers: readonly Answer[]): Replay {
  const done: StepAnswer[] = [];
  let step = nextStep(content, rotation, done);
  let last: HeroTask | undefined;
  for (const answer of answers) {
    if (step.kind === 'end') return { ok: false, reason: 'answer after end' };
    if (step.task.id !== answer.taskId) return { ok: false, reason: 'unexpected task' };
    if (!step.task.options.some((o) => o.id === answer.optionId)) return { ok: false, reason: 'unknown option' };
    last = step.task;
    done.push(...stepAnswers(content, [answer]));
    step = nextStep(content, rotation, done);
  }
  return { ok: true, step, last };
}

function missionOf(content: PublishedContent, task: HeroTask) {
  const mission = content.missions.find((m) => m.id === task.missionId);
  if (!mission) throw new Error(`Aufgabe ${task.id}: unbekannte Mission`);
  return { title: mission.title, intro: mission.intro };
}

// Lern-Rückmeldung nur nach einem Praxisfall (AK-8); sie nennt keine Rolle und keine Stufe.
const feedbackFor = (task?: HeroTask) =>
  task?.dimension === 'competence' && task.feedback ? { feedback: task.feedback } : {};

export async function playStep(db: Db, input: unknown, context: FinishContext): Promise<StepOutcome> {
  const parsed = StepRequest.safeParse(input);
  if (!parsed.success) return reject(400, 'invalid request');
  const { code, rotation, answers } = parsed.data;
  const group = await openGroupContent(db, code);
  if (!group) return reject(404, 'unknown group', 'Diesen Spiel-Link gibt es nicht oder nicht mehr.');
  const { content, version } = group;
  const result = replay(content, rotation, answers);
  if (!result.ok) return reject(400, result.reason);
  const feedback = feedbackFor(result.last);
  if (result.step.kind === 'end') {
    const card = heroCard(content, answers, version);
    const cells = parsed.data.firstPlay ? tally(content, answers) : [];
    const status = await finish(db, group.id, code, cells, context);
    if (status === 429) return reject(429, 'rate limit', 'Zu viele Abschlüsse. Bitte später erneut versuchen.');
    if (status === 404) return reject(404, 'unknown group', 'Diesen Spiel-Link gibt es nicht oder nicht mehr.');
    return { status: 200, body: { kind: 'card', card, ...feedback } };
  }
  const { task } = result.step;
  return {
    status: 200,
    body: {
      kind: 'task',
      mission: missionOf(content, task),
      task: { id: task.id, text: task.text, options: task.options.map(({ id, text }) => ({ id, text })) },
      ...feedback,
    },
  };
}
