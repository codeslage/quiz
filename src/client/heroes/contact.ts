import { roles } from '../../domain/heroes/ruleset.ts';
import { el } from '../dom.ts';
import { roleNames } from './role-names.ts';
import { wishNames } from './wish-names.ts';

// Kontaktanfrage nach der Einladung (Plan 02, Schritt 6; ADR 0008; AK-18, AK-19). Ein eigener, freiwilliger Schritt:
// nichts ist vorausgewählt, auch nicht die Rollen aus der Hero Card oder der Einladung. Gesendet werden nur die
// Angaben aus diesem Formular und der Spiel-Code, aus dem der Server allein den Kunden ermittelt.
const FALLBACK = 'Die Kontaktanfrage konnte nicht gesendet werden.';

let fieldCount = 0;
const nextId = (name: string) => `hc-contact-${name}-${String((fieldCount += 1))}`;

function field(label: string, attrs: Record<string, string>) {
  const id = nextId(attrs.name ?? 'field');
  const input = el('input', { attrs: { ...attrs, id, required: '' } });
  return { input, node: el('p', { class: 'hc-field' }, [el('label', { attrs: { for: id } }, [label]), input]) };
}

function checkbox(label: string, attrs: Record<string, string>) {
  const input = el('input', { attrs: { type: 'checkbox', ...attrs } });
  return { input, node: el('label', { class: 'hc-mentor' }, [input, label]) };
}

function group(legend: string, boxes: { node: HTMLElement }[]) {
  return el('fieldset', { class: 'hc-group' }, [el('legend', {}, [legend]), ...boxes.map((b) => b.node)]);
}

// Einwilligung mit eigener Erklärung; die Erklärung hängt per aria-describedby am Kästchen.
function consent(label: string, name: string, explanation: string, required: boolean) {
  const id = nextId(name);
  const box = checkbox(label, { name, 'aria-describedby': id, ...(required ? { required: '' } : {}) });
  return { input: box.input, nodes: [box.node, el('p', { class: 'hc-hint', attrs: { id } }, [explanation])] };
}

const checked = (inputs: HTMLInputElement[]) => inputs.filter((i) => i.checked).map((i) => i.value);

async function send(body: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const response = await fetch('/api/heroes/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.ok) return { ok: true };
    const data: unknown = await response.json().catch(() => ({}));
    const error = typeof data === 'object' && data !== null && 'error' in data ? data.error : undefined;
    return { ok: false, message: typeof error === 'string' ? error : `${FALLBACK} (Fehler ${response.status})` };
  } catch (error) {
    console.error('heroes contact failed', error);
    return { ok: false, message: `${FALLBACK} Keine Verbindung zum Server.` };
  }
}

function fields() {
  return {
    name: field('Name', { name: 'name', type: 'text', autocomplete: 'name', maxlength: '100' }),
    email: field('E-Mail', { name: 'email', type: 'email', autocomplete: 'email', maxlength: '254' }),
    wishes: Object.entries(wishNames).map(([wish, label]) => checkbox(label, { name: 'wishes', value: wish })),
    roles: roles.map((role) => checkbox(roleNames[role], { name: 'roles', value: role })),
    contact: consent(
      'Kontakt erlauben',
      'consentContact',
      'Das Beratungsteam darf mich zu dieser Anfrage kontaktieren. Ohne diese Einwilligung kann die Anfrage nicht gesendet werden.',
      true,
    ),
    share: consent(
      'Weitergabe erlauben',
      'consentShare',
      'Freiwillig: Das Beratungsteam darf meinen Namen und die gewählten Rollen an meine Führungskraft oder das Management weitergeben. Ohne diese Zustimmung bleibt die Anfrage beim Beratungsteam. Du kannst sie jederzeit beim Beratungsteam widerrufen; bereits Gelesenes kann aber nicht zurückgeholt werden.',
      false,
    ),
  };
}

type Fields = ReturnType<typeof fields>;

const requestBody = (code: string, f: Fields) => ({
  code,
  name: f.name.input.value,
  email: f.email.input.value,
  wishes: checked(f.wishes.map((b) => b.input)),
  roles: checked(f.roles.map((b) => b.input)),
  consentContact: f.contact.input.checked,
  consentShare: f.share.input.checked,
});

export function contactForm(code: string, onSent: () => void) {
  const f = fields();
  const submit = el('button', { class: 'hp-btn', attrs: { type: 'submit' } }, ['Kontaktanfrage senden']);
  const status = el('div', { attrs: { role: 'status' } });
  const form = el('form', { class: 'hc-form', attrs: { 'aria-label': 'Kontaktanfrage' } }, [
    el('p', {}, [
      'Gespeichert werden nur die Angaben aus diesem Formular, ohne Bezug zu deinem Spiel oder deiner Hero Card. Sie werden spätestens zwölf Monate nach dem letzten Kontakt gelöscht, auf Wunsch auch früher.',
    ]),
    f.name.node,
    f.email.node,
    group('Was wünschst du dir? (freiwillig)', f.wishes),
    group('Über welche Rollen möchtest du sprechen? (freiwillig)', f.roles),
    ...f.contact.nodes,
    ...f.share.nodes,
    submit,
    status,
  ]);

  // Pflichtfelder und Kontakt-Einwilligung prüft schon der Browser (required); der Server prüft alles noch einmal.
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit.disabled = true;
    status.replaceChildren();
    void send(requestBody(code, f)).then((result) => {
      if (result.ok) {
        const done = el('p', { attrs: { role: 'status', tabindex: '-1' } }, [
          'Kontaktanfrage eingegangen. Das Beratungsteam meldet sich bei dir.',
        ]);
        form.replaceWith(done);
        done.focus();
        onSent();
        return;
      }
      submit.disabled = false;
      status.replaceChildren(el('p', { class: 'hp-error', attrs: { role: 'alert' } }, [result.message]));
    });
  });
  return form;
}
