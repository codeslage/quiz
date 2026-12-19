import { dimensions, roles, ruleset } from '../../domain/heroes/ruleset.ts';

function wordHint(output: HTMLElement, value: string, limit: number) {
  const count = value.match(/\S+/gu)?.length ?? 0;
  output.textContent = count > limit ? `${count} Wörter. Empfohlen sind höchstens ${limit} Wörter.` : '';
}

function watchWords(form: HTMLFormElement) {
  for (const field of form.querySelectorAll<HTMLTextAreaElement>('textarea[data-words]')) {
    const hint = document.getElementById(field.id + '-hint')!;
    const update = () => wordHint(hint, field.value, Number(field.dataset.words));
    field.addEventListener('input', update);
    update();
  }
  for (const block of form.querySelectorAll<HTMLElement>('.competence')) {
    const update = () => {
      const feedback = Array.from(block.querySelectorAll('textarea'), (field) => field.value).join(' ');
      wordHint(block.querySelector<HTMLElement>('[data-feedback]')!, feedback, 40);
    };
    block.addEventListener('input', update);
    update();
  }
}

// Für jeden Platz in Discovery zählt die Kombination aus Rolle und Dimension, auch über Missionen hinweg.
function capacity(form: HTMLFormElement) {
  const discovery = new Set<string>();
  for (const phase of form.querySelectorAll<HTMLSelectElement>('select[name$=".phase"]')) {
    const id = form.elements.namedItem(phase.name.replace(/phase$/, 'id'));
    if (phase.value === 'discovery' && id instanceof HTMLInputElement) discovery.add(id.value);
  }
  const occupied = new Set<string>();
  const extra = new Set<HTMLElement>();
  for (const task of form.querySelectorAll<HTMLElement>('[data-task]')) {
    const value = (key: string) => task.querySelector<HTMLSelectElement>(`select[name$=".${key}"]`)!.value;
    if (!discovery.has(value('missionId'))) continue;
    const slot = value('role') + '/' + value('dimension');
    if (occupied.has(slot)) extra.add(task.querySelector<HTMLElement>('[data-capacity]')!);
    occupied.add(slot);
  }
  const full = occupied.size === roles.length * dimensions.length;
  for (const hint of form.querySelectorAll<HTMLElement>('[data-capacity]')) {
    hint.textContent =
      full && extra.has(hint) ? `Alle ${ruleset.max} Plätze sind belegt. Diese Discovery-Aufgabe ist zusätzlich.` : '';
  }
}

const form = document.querySelector<HTMLFormElement>('[data-editor]');
if (form) {
  watchWords(form);
  capacity(form);
  form.addEventListener('change', () => capacity(form));
}
