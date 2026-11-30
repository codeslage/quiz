import { z } from 'zod';

// Einsendung eines abgeschlossenen Durchgangs (AK-5, AK-21). Nur Version und gewählte Antwort-IDs; ein vom Browser
// mitgeschicktes Ergebnis oder andere Felder werden abgelehnt, nicht entfernt. Der Server rechnet selbst.
const id = z
  .string()
  .regex(/^[a-z0-9-]+$/)
  .max(64);

export const Submission = z.strictObject({
  versionId: z.uuid(),
  answers: z.record(id, id).refine((answers) => Object.keys(answers).length <= 200, 'zu viele Antworten'),
});

export type Submission = z.infer<typeof Submission>;
