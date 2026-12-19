import { z } from 'zod';
import { StepRequest } from '../../domain/heroes/requests.ts';
import { el } from '../dom.ts';

// AK-39: Der Code bleibt im Pfad. Nur beim Speichern während der Rückmeldung ist die sichtbare Frage schon beantwortet.
const SavedGame = StepRequest.omit({ code: true })
  .extend({ feedback: z.literal(true).optional() })
  .refine((state) => !state.feedback || state.answers.length > 0);
type SavedGame = z.infer<typeof SavedGame>;

// Alle Felder des Schemas sind ASCII (UUIDs, Zahlen und Wahrheitswerte).
export function encodeGame({ rotation, firstPlay, answers, feedback }: SavedGame): string {
  return btoa(JSON.stringify({ rotation, firstPlay, answers, feedback }))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export function decodeGame(encoded: string): SavedGame | undefined {
  // 48 Antworten aus je zwei UUIDs passen samt Kodierung in 8 KiB.
  if (encoded.length > 8192 || !/^[A-Za-z0-9_-]+$/.test(encoded)) return undefined;
  try {
    const json = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'));
    const parsed = SavedGame.safeParse(JSON.parse(json));
    return parsed.success && encodeGame(parsed.data) === encoded ? parsed.data : undefined;
  } catch (error) {
    if (!(error instanceof SyntaxError || error instanceof DOMException)) throw error;
    return undefined;
  }
}

function linkPanel(state: SavedGame) {
  const field = el('input', { attrs: { id: 'hp-link', type: 'text', readonly: '', autocomplete: 'off' } });
  field.value = location.origin + location.pathname + '#s=' + encodeGame(state);
  const copy = el('button', { class: 'hp-btn', attrs: { type: 'button' } }, ['Link kopieren']);
  const status = el('p', { attrs: { role: 'status' } });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = 'Link kopiert';
    } catch {
      field.select();
      status.textContent = 'Kopieren fehlgeschlagen. Bitte kopiere den markierten Link selbst.';
    }
  });
  return el('div', { class: 'hp-box' }, [
    el('p', {}, ['Der Link enthält deine bisherigen Antworten. Teile ihn nicht.']),
    el('p', { class: 'hc-field' }, [el('label', { attrs: { for: field.id } }, ['Weiterspiel-Link']), field]),
    copy,
    status,
  ]);
}

export function saveButton(state: SavedGame) {
  const button = el('button', { class: 'hp-btn hp-ghost', attrs: { type: 'button' } }, ['Stand speichern']);
  button.addEventListener('click', () => {
    const panel = linkPanel(state);
    button.replaceWith(panel);
    panel.querySelector('input')?.focus();
  });
  return button;
}
