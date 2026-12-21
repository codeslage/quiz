import { and, eq, gt } from 'drizzle-orm';
import type { Db } from '../../db/client.ts';
import { heroSavedGames } from '../../db/schema.ts';
import { GameProgress, ResumeRequest, SaveRequest } from '../../domain/heroes/requests.ts';
import { log } from '../log.ts';
import { hashCode, randomCode } from './codes.ts';
import type { FinishContext } from './finish.ts';
import { openGroupContent, replay } from './play.ts';

type Context = Pick<FinishContext, 'source' | 'limiter'>;
const WEEK_MS = 7 * 86_400_000;
const NOT_FOUND = 'Spielcode nicht gefunden oder abgelaufen.';
const LIMITED = 'Zu viele Anfragen. Bitte später erneut versuchen.';

function reject<S extends 400 | 404 | 409 | 429>(route: 'save' | 'resume', status: S, error: string) {
  log.info('heroes request rejected', { route, status, reason: error });
  return { status, body: { error } };
}

function activeGame(code: string, now: Date) {
  return and(eq(heroSavedGames.codeHash, hashCode(code)), gt(heroSavedGames.expiresAt, now));
}

export async function saveGame(db: Db, input: unknown, context: Context, now = new Date()) {
  if (!context.limiter.allow(context.source)) return reject('save', 429, LIMITED);
  const parsed = SaveRequest.safeParse(input);
  if (!parsed.success) return reject('save', 400, 'Ungültige Anfrage.');
  const { code, rotation, answers, saveCode } = parsed.data;
  const group = await openGroupContent(db, code);
  if (!group) return reject('save', 404, 'Diesen Spiel-Link gibt es nicht oder nicht mehr.');
  const result = replay(group.content, rotation, answers);
  if (!result.ok || result.step.kind === 'end') return reject('save', 409, 'Ungültiger Spielstand.');

  const state = { rotation, answers, expiresAt: new Date(now.getTime() + WEEK_MS) };
  if (saveCode) {
    // Kein Upsert: Ein zwischenzeitlich abgeschlossener oder abgelaufener Stand bleibt gelöscht.
    const changed = await db.orm.update(heroSavedGames).set(state).where(activeGame(saveCode, now));
    if (!changed.count) return reject('save', 404, NOT_FOUND);
    return { status: 201, body: { saveCode } } as const;
  }
  return createGame(db, state);
}

async function createGame(db: Db, state: GameProgress & { expiresAt: Date }) {
  // Bei einer Kollision niemals den fremden Stand überschreiben.
  for (let attempt = 0; attempt < 3; attempt++) {
    const saveCode = randomCode();
    const inserted = await db.orm
      .insert(heroSavedGames)
      .values({ ...state, codeHash: hashCode(saveCode) })
      .onConflictDoNothing();
    if (inserted.count) return { status: 201, body: { saveCode } } as const;
  }
  throw new Error('Kein eindeutiger Spielcode verfügbar.');
}

export async function resumeGame(db: Db, input: unknown, context: Context, now = new Date()) {
  if (!context.limiter.allow(context.source)) return reject('resume', 429, LIMITED);
  const parsed = ResumeRequest.safeParse(input);
  if (!parsed.success) return reject('resume', 404, NOT_FOUND);
  const { code, saveCode } = parsed.data;
  const group = await openGroupContent(db, code);
  if (!group) return reject('resume', 404, NOT_FOUND);
  const { rotation, answers } = heroSavedGames;
  const [row] = await db.orm.select({ rotation, answers }).from(heroSavedGames).where(activeGame(saveCode, now));
  const progress = GameProgress.safeParse(row);
  if (!progress.success) return reject('resume', 404, NOT_FOUND);
  const result = replay(group.content, progress.data.rotation, progress.data.answers);
  if (!result.ok || result.step.kind === 'end') return reject('resume', 404, NOT_FOUND);
  return { status: 200, body: progress.data } as const;
}
