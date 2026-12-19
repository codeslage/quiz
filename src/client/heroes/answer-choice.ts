import { el, srOnly } from '../dom.ts';

// Zweistufige Antwort: Die Optionen bilden eine Radiogruppe nach WAI-ARIA (eine Wahl aus mehreren, Pfeiltasten),
// die sich bis zum Bestätigen ändern lässt; erst „Antwort bestätigen“ sendet. So wirkt kein Klick endgültig, und alle
// Aufgaben sehen gleich aus.
type Option = { id: string; text: string };

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

function optionButton(option: Option, n: number) {
  return el('button', { class: 'hp-opt', attrs: { type: 'button', role: 'radio', 'aria-checked': 'false' } }, [
    el('span', { class: 'hp-key', attrs: { 'aria-hidden': 'true' } }, [String.fromCharCode(65 + n)]),
    el('span', {}, [option.text]),
    el('span', { class: 'hp-check', attrs: { 'aria-hidden': 'true' } }, ['✓']),
  ]);
}

function bindArrowKeys(group: HTMLElement, buttons: HTMLButtonElement[], select: (index: number) => void) {
  group.addEventListener('keydown', (event) => {
    const step = STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    const next = (current + step + buttons.length) % buttons.length;
    select(next);
    buttons[next]?.focus();
  });
}

// `headingId` benennt die Gruppe; `onConfirm` bekommt die zuletzt gewählte Option genau einmal.
export function answerChoice(
  options: Option[],
  headingId: string,
  onConfirm: (option: Option) => void,
  confirmedId?: string,
) {
  const buttons = options.map(optionButton);
  const group = el(
    'div',
    { class: 'hp-options', attrs: { role: 'radiogroup', 'aria-labelledby': headingId } },
    buttons,
  );
  const confirm = el('button', { class: 'hp-btn hp-confirm', attrs: { type: 'button', disabled: '' } }, [
    'Antwort bestätigen',
  ]);
  let chosen = -1;
  // Nur die gewählte (sonst die erste) Option ist per Tab erreichbar; dazwischen wechseln die Pfeiltasten.
  const select = (index: number) => {
    chosen = index;
    buttons.forEach((button, n) => {
      button.setAttribute('aria-checked', String(n === index));
      button.tabIndex = n === index ? 0 : -1;
    });
    confirm.disabled = false;
  };
  buttons.forEach((button, n) => {
    button.tabIndex = n === 0 ? 0 : -1;
    button.addEventListener('click', () => select(n));
  });
  bindArrowKeys(group, buttons, select);
  const lock = () => {
    confirm.disabled = true;
    for (const button of buttons) button.disabled = true;
    buttons[chosen]?.append(srOnly(' (deine Wahl)'));
  };
  if (confirmedId) {
    select(options.findIndex((option) => option.id === confirmedId));
    lock();
  }
  confirm.addEventListener('click', () => {
    const option = options[chosen];
    if (!option) return;
    lock();
    onConfirm(option);
  });
  return { group, confirm };
}
