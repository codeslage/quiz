import type { APIContext } from 'astro';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { getPlayableQuiz } from '../../server/quizzes.ts';
import { getDb } from '../../server/runtime.ts';
import { insertGroup, removeGroup } from '../../server/test-groups.ts';
import { POST } from './runs.ts';

// AK-20 (Rate-Limit sichtbar und protokolliert), AK-6 (IP nie im Log), AK-21 (kaputtes JSON → 400).
const IP = '203.0.113.77';

async function body() {
  const quest = await getPlayableQuiz(getDb(), 'ki-kompetenz-quest');
  const answers = Object.fromEntries(quest!.content.questions.map((q) => [q.id, q.answers[0]!.id]));
  return JSON.stringify({ versionId: quest!.versionId, answers });
}

const post = (payload: string, ip = IP) =>
  POST({
    request: new Request('http://127.0.0.1/api/runs', { method: 'POST', body: payload }),
    clientAddress: ip,
  } as unknown as APIContext) as Promise<Response>;

afterEach(() => vi.restoreAllMocks());
afterAll(() => removeGroup(getDb(), 'WORKSHOP23'));

describe('POST /api/runs', () => {
  it('lehnt kaputtes JSON mit 400 ab und protokolliert es', async () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void lines.push(args.join(' ')));
    expect((await post('{kaputt', '198.51.100.1')).status).toBe(400);
    expect(lines.some((l) => l.includes('"reason":"invalid json"'))).toBe(true);
  });

  it('lehnt die elfte Einsendung einer Quelle in der Stunde ab, sichtbar und ohne IP im Log', async () => {
    const lines: string[] = [];
    const capture = (...args: unknown[]) => void lines.push(args.join(' '));
    vi.spyOn(console, 'log').mockImplementation(capture);
    vi.spyOn(console, 'error').mockImplementation(capture);
    const payload = await body();
    const statuses = [];
    for (let i = 0; i < 10; i++) statuses.push((await post(payload)).status);
    expect(statuses).toEqual(Array(10).fill(201));
    const limited = await post(payload);
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: 'Zu viele Einsendungen. Bitte später noch einmal versuchen.' });
    expect(lines.some((line) => line.includes('"reason":"rate limit"'))).toBe(true);
    expect(lines.join('\n')).not.toContain(IP);
  });

  it('erlaubt über Gruppen-Links mehr Einsendungen je Quelle (Workshop hinter einer Firmen-IP)', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await insertGroup(getDb(), 'ki-kompetenz-quest', 'WORKSHOP23');
    const payload = JSON.stringify({ ...JSON.parse(await body()), playCode: 'WORKSHOP23' });
    const statuses = [];
    for (let i = 0; i < 61; i++) statuses.push((await post(payload, '198.51.100.60')).status);
    expect(statuses.slice(0, 60).every((s) => s === 201)).toBe(true);
    expect(statuses[60]).toBe(429);
  });

  it('lehnt zu große Einsendungen ab, ohne sie zu lesen', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    expect((await post('x'.repeat(70 * 1024), '198.51.100.70')).status).toBe(413);
  });

  it('zählt kaputtes JSON gegen die Grenze', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await post('{kaputt', '198.51.100.71')).status);
    expect(statuses.slice(0, 10).every((s) => s === 400)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
