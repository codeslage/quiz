import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { confirmation, CustomerRequest, GroupRequest, ResumeRequest, SaveRequest, StepRequest } from './requests.ts';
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

describe('Spielcodes (AK-33, AK-39)', () => {
  const progress = { code: valid.code, rotation: valid.rotation, answers: valid.answers };
  const lookup = { code: valid.code, saveCode: 'abcde-23456' };

  it('normalisiert Spielcodes für alle drei Wege und lehnt falsche Formate ab', () => {
    expect(ResumeRequest.parse(lookup).saveCode).toBe('ABCDE23456');
    expect(SaveRequest.parse({ ...progress, ...lookup }).saveCode).toBe('ABCDE23456');
    expect(StepRequest.parse({ ...valid, ...lookup }).saveCode).toBe('ABCDE23456');
    for (const saveCode of ['AB-CD-E23456', 'ABCD-E23456', 'ABCDE01234', 'ABCDE23456 ', '']) {
      expect(accepts({ ...valid, saveCode })).toBe(false);
      expect(SaveRequest.safeParse({ ...progress, saveCode }).success).toBe(false);
      expect(ResumeRequest.safeParse({ ...lookup, saveCode }).success).toBe(false);
    }
  });

  it('nimmt beim Speichern und Fortsetzen weder Erstspiel-Angabe noch sonstige Zusatzfelder an', () => {
    for (const extra of [{ firstPlay: true }, { feedback: true }, { email: 'test@example.org' }]) {
      expect(SaveRequest.safeParse({ ...progress, ...extra }).success).toBe(false);
      expect(ResumeRequest.safeParse({ ...lookup, ...extra }).success).toBe(false);
    }
  });
});

describe('Formulare des Beratungsteams (AK-32)', () => {
  const engagementEndsOn = '2028-02-29';
  it.each(['', '   ', 'x'.repeat(81)])('lehnt ungültige Namen ab: %s', (label) => {
    expect(CustomerRequest.safeParse({ label, engagementEndsOn }).success).toBe(false);
    expect(GroupRequest.safeParse({ label }).success).toBe(false);
  });

  it.each(['a', 'b'.repeat(80)])('prüft Grenzen nach dem Trimmen: %s', (label) => {
    expect(CustomerRequest.parse({ label: ` ${label} `, engagementEndsOn }).label).toBe(label);
    expect(GroupRequest.parse({ label: ` ${label} ` }).label).toBe(label);
  });

  it.each(['', ' ', '2027-02-29', '2027-1-01', '2027-01-01T00:00', '0000-01-01'])('lehnt Datum %s ab', (date) => {
    expect(CustomerRequest.safeParse({ label: 'a', engagementEndsOn: date }).success).toBe(false);
  });

  it('akzeptiert nur das genaue Bestätigungswort', () => {
    const schema = confirmation('Ende');
    expect(schema.safeParse({ confirmation: 'Ende' }).success).toBe(true);
    for (const word of ['', ' ', 'ende', ' Ende', 'Ende ', 'Ende'.repeat(50)]) {
      expect(schema.safeParse({ confirmation: word }).success).toBe(false);
    }
  });

  it('lehnt Zusatzfelder ab', () => {
    const extra = { label: 'a', id: 'b' };
    expect(CustomerRequest.safeParse({ ...extra, engagementEndsOn }).success).toBe(false);
    expect(GroupRequest.safeParse(extra).success).toBe(false);
    expect(confirmation('Ende').safeParse({ confirmation: 'Ende', id: 'b' }).success).toBe(false);
  });
});
