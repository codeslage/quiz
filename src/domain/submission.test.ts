import { describe, expect, it } from 'vitest';
import { Submission } from './submission.ts';

// AK-21: Einsendungen werden streng geprüft; Ungültiges wird abgelehnt, nicht repariert.
const valid = { versionId: '6f1c2b8e-8a4d-4c1e-9a6b-2f3d4e5a6b7c', answers: { q01: 'q01-2' } };

describe('Submission', () => {
  it('nimmt eine gültige Einsendung an', () => {
    expect(Submission.safeParse(valid).success).toBe(true);
  });

  it('lehnt zusätzliche Felder ab, etwa ein mitgeschicktes Ergebnis', () => {
    expect(Submission.safeParse({ ...valid, result: { percent: 100 } }).success).toBe(false);
  });

  it('lehnt eine ungültige Versions-ID ab', () => {
    expect(Submission.safeParse({ ...valid, versionId: '1; drop table runs' }).success).toBe(false);
  });

  it('lehnt Antworten ab, die keine IDs sind', () => {
    expect(Submission.safeParse({ ...valid, answers: { q01: 3 } }).success).toBe(false);
    expect(Submission.safeParse({ ...valid, answers: { 'q01<script>': 'x' } }).success).toBe(false);
  });

  it('begrenzt die Zahl der Antworten', () => {
    const answers = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`q${i}`, `q${i}-1`]));
    expect(Submission.safeParse({ ...valid, answers }).success).toBe(false);
  });
});
