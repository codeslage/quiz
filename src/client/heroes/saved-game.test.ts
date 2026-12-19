import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decodeGame, encodeGame } from './saved-game.ts';

const answer = { taskId: randomUUID(), optionId: randomUUID() };
const game = { answers: [answer], rotation: 7 };

describe('Weiterspiel-Link (AK-39)', () => {
  it.each([game, { ...game, answers: [] }, { ...game, feedback: true as const }])(
    'erhält den Stand als base64url-JSON',
    (state) => {
      const encoded = encodeGame(state);
      expect(encoded).toBe(Buffer.from(JSON.stringify(state)).toString('base64url'));
      expect(decodeGame(encoded)).toEqual(state);
    },
  );

  it('übernimmt die Erstspiel-Angabe weder aus dem laufenden Spiel noch aus alten Links', () => {
    const oldGame = { rotation: game.rotation, firstPlay: true, answers: game.answers };
    expect(decodeGame(encodeGame(oldGame))).toEqual(game);
    expect(decodeGame(Buffer.from(JSON.stringify(oldGame)).toString('base64url'))).toBeUndefined();
  });

  it.each(['', 'kaputt', '====', 'abc+', 'abc/', 'a'.repeat(10000)])(
    'lehnt ungültige Kodierung oder JSON ab',
    (value) => {
      expect(decodeGame(value)).toBeUndefined();
    },
  );

  it.each([
    { ...game, rotation: 8 },
    { ...game, firstPlay: false },
    { ...game, code: 'DEMOHEROES' },
    { ...game, answers: [{ ...answer, role: 'coding' }] },
    { ...game, answers: [{ ...answer, optionId: 'best' }] },
    { ...game, answers: Array(49).fill(answer) },
    { ...game, feedback: true, answers: [] },
  ])('lehnt einen ungültigen Stand ab', (state) => {
    expect(decodeGame(Buffer.from(JSON.stringify(state)).toString('base64url'))).toBeUndefined();
  });
});
