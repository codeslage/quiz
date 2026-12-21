import { z } from 'zod';
import { roles, ruleset } from './ruleset.ts';

// Schrittanfrage des Spiels (Plan „Endpunkte und Seiten“, ADR 0006, AK-32): Spiel-Code, Rotation, Erstspiel-Angabe
// und alle bisherigen Antworten. Veröffentlichte Inhaltsstände tragen nur UUIDs als IDs. Zusatzfelder werden
// abgelehnt, nicht entfernt; ob die Antworten zum Ablauf passen, prüft erst der Server beim Nachrechnen.
const Answer = z.strictObject({ taskId: z.uuid(), optionId: z.uuid() });

export const SaveCode = z
  .string()
  .regex(/^[A-Z2-7]{5}-?[A-Z2-7]{5}$/i)
  .transform((value) => value.replace('-', '').toUpperCase());

export const StepRequest = z.strictObject({
  // 10 Zeichen Base32 (Plan „Tabellen“, hero_groups.play_code).
  code: z.string().regex(/^[A-Z2-7]{10}$/),
  rotation: z
    .number()
    .int()
    .min(0)
    .max(roles.length - 1),
  firstPlay: z.boolean(),
  saveCode: SaveCode.optional(),
  answers: z.array(Answer).max(ruleset.max),
});

export type StepRequest = z.infer<typeof StepRequest>;

export const SaveRequest = StepRequest.omit({ firstPlay: true });
export const ResumeRequest = StepRequest.pick({ code: true, saveCode: true }).required();
export const GameProgress = StepRequest.pick({ rotation: true, answers: true });
export type GameProgress = z.infer<typeof GameProgress>;

// Kontaktanfrage nach der Hero Card (ADR 0008, AK-18, AK-19, AK-32): nur Spiel-Code (zum Ermitteln des Kunden), Name,
// E-Mail, Wünsche, selbst gewählte Rollen und die beiden Einwilligungen. Antworten, Hero Card oder Gruppe haben hier
// keinen Platz; jedes weitere Feld führt zur Ablehnung. Ohne Einwilligung zum Kontakt keine Anfrage.
const wishes = ['community', 'mentoring', 'offer-guidance', 'seek-guidance'] as const;
export type Wish = (typeof wishes)[number];

const unique = <T>(items: readonly T[]) => new Set(items).size === items.length;

export const ContactRequest = z.strictObject({
  code: StepRequest.shape.code,
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().max(254).pipe(z.email()),
  wishes: z.array(z.enum(wishes)).max(wishes.length).refine(unique),
  roles: z.array(z.enum(roles)).max(roles.length).refine(unique).default([]),
  consentContact: z.literal(true),
  consentShare: z.boolean(),
});

// Aktionen des Beratungsteams auf der Detailseite eines Kontakts (AK-19, AK-34, AK-32). Die Formularfelder kommen
// als Text; der Empfänger wird als Funktion erfasst, nicht als Person.
export const ContactAction = z.discriminatedUnion('intent', [
  z.strictObject({ intent: z.literal('share'), recipient: z.string().trim().min(1).max(120) }),
  z.strictObject({ intent: z.literal('revoke') }),
  z.strictObject({ intent: z.literal('informed'), shareId: z.uuid() }),
  z.strictObject({ intent: z.literal('delete') }),
]);

// Redaktion und Gruppenverwaltung (AK-32). Das Jahr 0000 kennt PostgreSQL nicht.
const label = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((value) => !value.includes('\0'));
export const GroupRequest = z.strictObject({ label });
export const CustomerRequest = GroupRequest.extend({
  engagementEndsOn: z.iso.date().refine((date) => !date.startsWith('0000')),
});
export const confirmation = (word: string) => z.strictObject({ confirmation: z.literal(word) });
