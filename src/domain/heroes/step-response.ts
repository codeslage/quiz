import { z } from 'zod';
import { roles } from './ruleset.ts';

// Nur die gerade gewählte Option erhält ein Urteil (AK-7, AK-8). Die nächste Aufgabe enthält nur Anzeigedaten.
const text = z.string().regex(/\S/);
const option = z.strictObject({ id: text, text });
const feedback = z.strictObject({ verdict: z.enum(['best', 'good', 'other']), better: text, reason: text });
const interest = z.strictObject({
  role: z.enum(roles),
  interest: z.enum(['eher nicht', 'eher weniger', 'gern', 'sehr gern']),
  offer: text,
});
const recommendation = interest.extend({
  competence: z.enum(['bestätigt', 'im Aufbau']),
  experience: z.enum(['noch nie', 'ein- oder zweimal', 'ab und zu', 'regelmäßig']),
  nextStep: text,
});
const card = z.strictObject({
  contentVersion: text,
  rulesetVersion: text,
  notice: z.literal('Orientierung, keine Beurteilung'),
  profile: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('open'), interests: z.array(interest).length(roles.length).readonly() }),
    z.strictObject({ kind: z.literal('roles'), roles: z.array(recommendation).min(1).readonly() }),
  ]),
});

export const StepResponse = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('task'),
    mission: z.strictObject({ number: z.int().min(1).max(3), title: text, intro: text }),
    task: option.extend({ options: z.array(option).min(2) }),
    feedback: feedback.optional(),
  }),
  z.strictObject({ kind: z.literal('card'), card, feedback: feedback.optional() }),
]);
export type StepResponse = z.infer<typeof StepResponse>;
