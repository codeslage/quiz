import { z } from 'zod';
import { roles, ruleset } from './ruleset.ts';

// Schrittanfrage des Spiels (Plan „Endpunkte und Seiten“, ADR 0006, AK-32): Spiel-Code, Rotation, Erstspiel-Angabe
// und alle bisherigen Antworten. Veröffentlichte Inhaltsstände tragen nur UUIDs als IDs. Zusatzfelder werden
// abgelehnt, nicht entfernt; ob die Antworten zum Ablauf passen, prüft erst der Server beim Nachrechnen.
const Answer = z.strictObject({ taskId: z.uuid(), optionId: z.uuid() });

export const StepRequest = z.strictObject({
  // 10 Zeichen Base32 (Plan „Tabellen“, hero_groups.play_code).
  code: z.string().regex(/^[A-Z2-7]{10}$/),
  rotation: z
    .number()
    .int()
    .min(0)
    .max(roles.length - 1),
  firstPlay: z.boolean(),
  answers: z.array(Answer).max(ruleset.max),
});

export type StepRequest = z.infer<typeof StepRequest>;
