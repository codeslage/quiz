import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { StepRequest } from './requests.ts';
import { ruleset } from './ruleset.ts';

// T-14, AK-32: Schrittanfragen werden streng geprüft; Ungültiges wird abgelehnt, nicht repariert.
const answer = () => ({ taskId: randomUUID(), optionId: randomUUID() });
const valid = { code: 'DEMOHEROES', rotation: 0, firstPlay: true, answers: [answer()] };
const accepts = (input: unknown) => StepRequest.safeParse(input).success;

describe('StepRequest', () => {
  it('nimmt eine gültige Anfrage an, auch ohne Antworten und für jede Rotation 0–7', () => {
    expect(accepts(valid)).toBe(true);
    expect(accepts({ ...valid, answers: [], firstPlay: false })).toBe(true);
    for (let rotation = 0; rotation < 8; rotation++) expect(accepts({ ...valid, rotation })).toBe(true);
  });

  it('verlangt einen Code aus 10 Zeichen Base32 in Großbuchstaben', () => {
    for (const code of ['offen23456', 'OFFEN2345', 'OFFEN234567', 'OFFEN23450', 'OFFEN23451', '/heroes/x']) {
      expect(accepts({ ...valid, code })).toBe(false);
    }
  });

  it('lehnt Rotationen außerhalb von 0–7 und gebrochene Zahlen ab', () => {
    for (const rotation of [-1, 8, 1.5, '1']) expect(accepts({ ...valid, rotation })).toBe(false);
  });

  it('verlangt firstPlay als Wahrheitswert', () => {
    const withoutFirstPlay: Record<string, unknown> = { ...valid };
    delete withoutFirstPlay.firstPlay;
    expect(accepts(withoutFirstPlay)).toBe(false);
    expect(accepts({ ...valid, firstPlay: 'ja' })).toBe(false);
  });

  it('erlaubt höchstens max Antworten', () => {
    const answers = (n: number) => Array.from({ length: n }, answer);
    expect(accepts({ ...valid, answers: answers(ruleset.max) })).toBe(true);
    expect(accepts({ ...valid, answers: answers(ruleset.max + 1) })).toBe(false);
  });

  it('lehnt Antworten ab, die keine IDs eines Inhaltsstands sind', () => {
    expect(accepts({ ...valid, answers: [{ taskId: 'coding-comp-1', optionId: randomUUID() }] })).toBe(false);
    expect(accepts({ ...valid, answers: [{ taskId: randomUUID(), optionId: 3 }] })).toBe(false);
    expect(accepts({ ...valid, answers: [{ taskId: randomUUID() }] })).toBe(false);
  });

  it('lehnt Zusatzfelder ab, oben wie in einer Antwort', () => {
    expect(accepts({ ...valid, role: 'coding' })).toBe(false);
    expect(accepts({ ...valid, answers: [{ ...answer(), level: 3 }] })).toBe(false);
  });
});
