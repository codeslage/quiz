import { z } from 'zod';
import { GameProgress, SaveCode, type StepRequest } from '../../domain/heroes/requests.ts';
import { el } from '../dom.ts';
import { postGame } from './post-game.ts';

type View = { panel: HTMLElement; code: string };
export type ResumedGame = GameProgress & { saveCode: string };
const SaveResponse = z.strictObject({ saveCode: SaveCode });

function codePanel(code: string) {
  const formatted = code.slice(0, 5) + '-' + code.slice(5);
  const display = el('p', { attrs: { 'data-save-code': '', tabindex: '-1' } }, ['Dein Spielcode: ' + formatted]);
  const copy = el('button', { class: 'hp-btn', attrs: { type: 'button' } }, ['Code kopieren']);
  const status = el('p', { attrs: { role: 'status' } });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      status.textContent = 'Code kopiert';
    } catch {
      status.textContent = 'Kopieren fehlgeschlagen. Bitte kopiere den Spielcode selbst.';
    }
  });
  const panel = el('div', { class: 'hp-box' }, [
    display,
    copy,
    status,
    el('p', {}, [
      'Mit diesem Code kannst du 7 Tage lang über den Spiel-Link deiner Gruppe weiterspielen. Wir speichern dafür nur deine bisherigen Antworten, ohne Bezug zu dir oder deiner Gruppe. Nach dem Abschluss oder nach 7 Tagen wird der Stand gelöscht.',
    ]),
  ]);
  return { panel, display };
}

function alertMessage(message: string) {
  return el('p', { class: 'hp-error', attrs: { role: 'alert' } }, [message]);
}

export function saveButton(game: View & StepRequest) {
  const button = el('button', { class: 'hp-btn hp-ghost', attrs: { type: 'button' } }, ['Stand speichern']);
  const output = el('div');
  button.addEventListener('click', async () => {
    // Bis der Code vorliegt, darf kein weiterer Schritt (insbesondere kein Abschluss) gesendet werden.
    game.panel.inert = true;
    output.replaceChildren();
    const { code, rotation, answers } = game;
    const save = () =>
      postGame('save', { code, rotation, answers, saveCode: game.saveCode }, SaveResponse, 'Speichern fehlgeschlagen.');
    let result = await save();
    if (!result.ok && result.status === 404 && game.saveCode) {
      delete game.saveCode;
      result = await save();
    }
    game.panel.inert = false;
    if (!result.ok) {
      output.append(alertMessage(result.message));
      button.focus();
      return;
    }
    game.saveCode = result.body.saveCode;
    const { panel, display } = codePanel(game.saveCode);
    output.append(panel);
    display.focus();
  });
  return el('div', {}, [button, output]);
}

export function resumeControl(view: View, onResume: (state: ResumedGame) => void) {
  const button = el('button', { class: 'hp-btn hp-ghost', attrs: { type: 'button' } }, ['Spielstand fortsetzen']);
  const field = el('input', { attrs: { id: 'hp-code', autocomplete: 'off', spellcheck: 'false' } });
  const error = el('div');
  const form = el('form', { class: 'hp-box' }, [
    el('p', { class: 'hc-field' }, [el('label', { attrs: { for: field.id } }, ['Spielcode']), field]),
    el('button', { class: 'hp-btn', attrs: { type: 'submit' } }, ['Fortsetzen']),
    error,
  ]);
  const control = el('div', {}, [button]);
  button.addEventListener('click', () => {
    control.replaceChildren(form);
    field.focus();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    view.panel.inert = true;
    const saveCode = field.value.trim();
    error.replaceChildren();
    const result = await postGame('resume', { code: view.code, saveCode }, GameProgress, 'Fortsetzen fehlgeschlagen.');
    view.panel.inert = false;
    if (!result.ok) {
      error.append(alertMessage(result.message));
      field.focus();
      return;
    }
    onResume({ ...result.body, saveCode });
  });
  return control;
}
