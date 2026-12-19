import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { expect, onTestFinished } from 'vitest';
import type { Db } from '../../db/client.ts';
import { heroContacts, heroContentVersions, heroCustomers, heroGroups } from '../../db/schema.ts';
import { HeroDraft, type PublishedContent } from '../../domain/heroes/content.ts';
import { nextStep, stepAnswers } from '../../domain/heroes/engine.ts';
import { phaseOf, type Answer } from '../../domain/heroes/evidence.ts';
import { testContent } from '../../domain/heroes/test-content.ts';
import { createBurstCounter } from './burst.ts';
import { publishContent } from './content.ts';
import { archiveGroup, changeGroup, listGroups } from './groups.ts';
import { playStep } from './play.ts';
import { changeReport } from './reports.ts';

// Die späteren Phasen ergeben Hero-Einstufungen, dürfen die Verteilung aus Discovery aber nicht verschieben.
function answersFor(content: PublishedContent, discovery: 2 | 3) {
  const answers: Answer[] = [];
  let step = nextStep(content, 0, []);
  while (step.kind === 'task') {
    const { task } = step;
    const level = phaseOf(content, task) === 'discovery' ? discovery : 3;
    answers.push({ taskId: task.id, optionId: task.options.find((option) => option.level === level)!.id });
    step = nextStep(content, 0, stepAnswers(content, answers));
  }
  return answers;
}

export async function archivedGroup(db: Db, firstPlays = 10, repeats = 0, burstLimit = 50) {
  const customerId = randomUUID();
  await db.orm.insert(heroCustomers).values({ id: customerId, label: 'Intern', engagementEndsOn: '2099-12-31' });
  onTestFinished(async () => {
    await db.orm.delete(heroContacts).where(eq(heroContacts.customerId, customerId));
    await db.orm.delete(heroGroups).where(eq(heroGroups.customerId, customerId));
    await db.orm.delete(heroContentVersions).where(eq(heroContentVersions.customerId, customerId));
    await db.orm.delete(heroCustomers).where(eq(heroCustomers.id, customerId));
  });
  const version = await publishContent(db.orm, customerId, testContent());
  if (!version.ok) throw new Error('Testinhalt nicht veröffentlichbar');
  const [row] = await db.orm.select().from(heroContentVersions).where(eq(heroContentVersions.id, version.id));
  const parsed = HeroDraft.parse(row!.content);
  const content = { ...parsed, ruleset: parsed.ruleset! };
  expect(await changeGroup(db, customerId, { label: 'Pilot' })).toMatchObject({ ok: true });
  const [group] = await listGroups(db, customerId);
  const { id, playCode } = group!;
  await db.orm.insert(heroContacts).values({
    customerId,
    name: 'Testperson',
    email: 'person@example.org',
    wishes: ['community'],
    roles: ['coding'],
    consentShare: true,
  });
  const burst = createBurstCounter({ limit: burstLimit, windowMs: 60000, now: () => 0 });
  const context = { source: 'test', limiter: { allow: () => true }, burst };
  const profiles = [answersFor(content, 2), answersFor(content, 3)];
  for (let i = 0; i < firstPlays + repeats; i++) {
    const input = { code: playCode, rotation: 0, firstPlay: i < firstPlays, answers: profiles[i % 2] };
    expect(await playStep(db, input, context)).toMatchObject({ status: 200, body: { kind: 'card' } });
  }
  expect(await archiveGroup(db.orm, id, { confirmation: 'Teilnahmeschluss' })).toMatchObject({ ok: true });
  return id;
}

export async function release(db: Db, id: string) {
  const result = await changeReport(db, id, { intent: 'release' });
  if (!result.ok || !result.token) throw new Error('Freigabe fehlgeschlagen');
  return result.token;
}
