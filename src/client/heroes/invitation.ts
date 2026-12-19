import type { HeroCard } from '../../domain/heroes/card.ts';
import type { Role } from '../../domain/heroes/ruleset.ts';
import { el } from '../dom.ts';
import { contactForm } from './contact.ts';
import { roleNames } from './role-names.ts';

const topics: Record<Role, string> = {
  automation: 'Automatisierung',
  coding: 'Coding',
  process: 'Prozessgestaltung',
  prompt: 'Prompting',
  data: 'Datenanalyse',
  creative: 'kreatives Arbeiten mit KI',
  guardian: 'sicheren KI-Einsatz',
  ambassador: 'die Vermittlung von KI-Wissen',
};

// Die Auswahl bleibt nur im DOM. Beim Kontakt werden Rollen erneut und freiwillig angegeben (contact.ts).
function choice(question: string, yes: string, onChoice?: (accepted: boolean) => void) {
  const buttons = [yes, 'Heute nicht'].map((label) =>
    el('button', { class: 'hp-btn hp-ghost', attrs: { type: 'button', 'aria-pressed': 'false' } }, [label]),
  );
  for (const button of buttons)
    button.addEventListener('click', () => {
      for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
      onChoice?.(button === buttons[0]);
    });
  return el('div', { class: 'hc-choice', attrs: { role: 'group', 'aria-label': question } }, buttons);
}

// `code` ist der Spiel-Code; das Kontaktformular sendet ihn nur, damit der Server den Kunden findet (ADR 0008).
export function invitation(card: HeroCard, code: string) {
  const title = 'Wie geht es für dich weiter?';
  const section = el('section', { class: 'hp-box hc-invite', attrs: { 'aria-label': title } }, [
    el('h2', {}, [title]),
    el('p', {}, [
      'Deine Antworten auf diese Fragen bleiben auf dieser Seite und werden nicht gesendet. Gespeichert wird nur, was du unten im Kontaktformular selbst angibst und absendest.',
    ]),
  ]);
  if (card.profile.kind === 'roles') {
    if (card.profile.roles.length > 1)
      section.append(el('p', {}, ['Du kannst dich für eine, mehrere oder keine Rolle entscheiden.']));
    for (const { role, competence, offer } of card.profile.roles) {
      const hero = competence === 'bestätigt';
      const question = hero
        ? `Du hast die Aufgaben für ${roleNames[role]} gemeistert. Möchtest du diese Rolle übernehmen?`
        : `Möchtest du ${topics[role]} mit Unterstützung ausprobieren?`;
      section.append(
        el('h3', {}, [question]),
        el('p', {}, [offer]),
        choice(question, 'Ja, gern'),
        el('label', { class: 'hc-mentor' }, [
          el('input', { attrs: { type: 'checkbox', autocomplete: 'off' } }),
          roleNames[role] + (hero ? ' – Ich möchte andere begleiten.' : ' – Ich wünsche mir Begleitung.'),
        ]),
      );
    }
  }
  const status = el('p', { attrs: { role: 'status' } });
  // Das Formular entsteht erst nach „Ja“ und verschwindet bei „Heute nicht“ wieder; Eingaben bleiben dabei erhalten.
  const community = choice('Community und Mentoring', 'Ja, ich möchte mehr erfahren', (accepted) => {
    status.textContent = accepted
      ? 'Das Beratungsteam hilft dir, eine passende Runde zu finden. Für eine Kontaktanfrage ist eine eigene Einwilligung nötig. Du hast noch nichts abgeschickt.'
      : 'Deine Hero Card bleibt hier. Du kannst sie jederzeit drucken.';
    if (accepted) status.after(form);
    else form.remove();
  });
  const form = contactForm(code, () => {
    status.textContent = '';
    for (const button of community.querySelectorAll('button')) button.disabled = true;
  });
  section.append(
    el('h3', {}, ['Community und Mentoring']),
    el('p', {}, [
      'In der Community könnt ihr gemeinsam KI ausprobieren und voneinander lernen. Für ein Mentoring bringt euch das Beratungsteam nur zusammen, wenn ihr beide es möchtet.',
    ]),
    community,
    status,
  );
  return section;
}
