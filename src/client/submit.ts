import type { Comparison } from '../domain/aggregate.ts';
import type { Answers, RunResult } from '../domain/scoring.ts';

// Schickt den abgeschlossenen Durchgang an den Server (AK-5). Nur Version und Antwort-IDs, nie ein Ergebnis.
// Bei Ablehnung (z. B. Rate-Limit, AK-20) bekommt die spielende Person die Meldung des Servers zu sehen.
export type SubmitResult =
  { saved: true; result: RunResult; comparison: Comparison } | { saved: false; message: string };

const FALLBACK = 'Dein Ergebnis konnte nicht gespeichert werden.';

export async function submitRun(versionId: string, answers: Answers, playCode?: string): Promise<SubmitResult> {
  try {
    const response = await fetch('/api/runs', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ versionId, answers, ...(playCode ? { playCode } : {}) }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      result?: RunResult;
      comparison?: Comparison;
      error?: string;
    };
    if (response.ok && body.result && body.comparison) {
      return { saved: true, result: body.result, comparison: body.comparison };
    }
    return { saved: false, message: `${FALLBACK} ${body.error ?? `Fehler auf dem Server (${response.status}).`}` };
  } catch (error) {
    console.error('submit failed', error);
    return { saved: false, message: `${FALLBACK} Keine Verbindung zum Server.` };
  }
}
