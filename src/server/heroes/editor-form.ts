import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { HeroDraft, MAX_ITEMS, type HeroContent } from '../../domain/heroes/content.ts';
import { roles } from '../../domain/heroes/ruleset.ts';

const Intent = z.union([
  z.enum(['save', 'publish', 'missions', 'contexts', 'tasks', 'roles']),
  z.string().regex(/^tasks\.(0|[1-9]\d{0,2})\.options$/),
  z.string().regex(/^remove\.(missions|contexts|roles|tasks)(\.\d{1,3}\.options)?\.\d{1,3}$/),
]);

// Jedes Feld kommt genau einmal vor. Keine Schlüssel aus dem Formular als Objektpfade schreiben.
function fieldsOf(form: FormData) {
  const fields = new Map<string, string>();
  for (const [key, value] of form) {
    if (fields.has(key) || typeof value !== 'string' || value.includes('\0')) return undefined;
    fields.set(key, value.replaceAll('\r\n', '\n'));
  }
  return fields;
}

export function flatFields(form: FormData) {
  const fields = fieldsOf(form);
  return fields && Object.fromEntries(fields);
}

// Wie doppelte Felder wird ein unlesbares Formular durch das Aktionsschema abgelehnt.
export async function readFlatForm(request: Request) {
  const form = await request.formData().catch((error: unknown) => {
    if (error instanceof TypeError) return undefined;
    throw error;
  });
  return form && flatFields(form);
}

function readers(fields: Map<string, string>) {
  const take = (key: string) => {
    const value = fields.get(key);
    fields.delete(key);
    return value;
  };
  const rows = <T>(name: string, marker: string, read: (path: string) => T) => {
    const items: T[] = [];
    while (fields.has(`${name}.${items.length}.${marker}`)) items.push(read(`${name}.${items.length}`));
    return items;
  };
  return { take, rows };
}

function readDraft(fields: Map<string, string>) {
  const { take, rows } = readers(fields);
  const tasks = rows('tasks', 'id', (p) => {
    const contextId = take(p + '.contextId');
    const better = take(p + '.feedback.better');
    const reason = take(p + '.feedback.reason');
    const dimension = take(p + '.dimension');
    const options = rows(p + '.options', 'id', (o) => {
      const level = take(o + '.level');
      return {
        id: take(o + '.id'),
        text: take(o + '.text'),
        level: level && /^[0-3]$/.test(level) ? Number(level) : level,
      };
    });
    return {
      id: take(p + '.id'),
      missionId: take(p + '.missionId'),
      role: take(p + '.role'),
      dimension,
      text: take(p + '.text'),
      options,
      ...(contextId ? { contextId } : {}),
      ...(better !== undefined || reason !== undefined ? { feedback: { better, reason } } : {}),
    };
  });
  return HeroDraft.safeParse(
    {
      story: { title: take('story.title'), intro: take('story.intro'), notice: take('story.notice') },
      missions: rows('missions', 'id', (p) => ({
        id: take(p + '.id'),
        phase: take(p + '.phase'),
        title: take(p + '.title'),
        intro: take(p + '.intro'),
      })),
      contexts: rows('contexts', 'id', (p) => ({ id: take(p + '.id'), name: take(p + '.name') })),
      roles: rows('roles', 'role', (p) => ({
        role: take(p + '.role'),
        nextStep: take(p + '.nextStep'),
        offer: take(p + '.offer'),
      })),
      tasks,
    },
    { error: z.locales.de().localeError },
  );
}

const option = () => ({ id: randomUUID(), text: '', level: 0 });

type Refusal = { path: (string | number)[]; message: string };
const refuse = (path: (string | number)[], message: string): Refusal => ({ path, message });
const noop = (path: (string | number)[]) => refuse(path, 'Die Aktion ist hier nicht möglich.');
const tooMany = (path: (string | number)[]) => refuse(path, 'Es sind höchstens 200 Einträge möglich.');

function stillUsed(draft: HeroContent, section: string | undefined, i: number): Refusal | undefined {
  const [label, id, key, rows] =
    section === 'missions'
      ? ['Mission', draft.missions[i]?.id, 'missionId', 'missions']
      : ['Kontext', draft.contexts[i]?.id, 'contextId', 'contexts'];
  const task =
    id === undefined || (section !== 'missions' && section !== 'contexts')
      ? -1
      : draft.tasks.findIndex((t) => t[key as 'missionId' | 'contextId'] === id);
  return task < 0 ? undefined : refuse([rows!, i], `${label} wird noch in Aufgabe ${task + 1} verwendet.`);
}

// Gibt den Grund zurück, wenn die Aktion abgelehnt wird; sonst ändert sie den Entwurf.
function removeRow(draft: HeroContent, intent: string): Refusal | undefined {
  const [, section, index, nested, optionIndex] = intent.split('.');
  const i = Number(index);
  if (nested) {
    const removed = section === 'tasks' && draft.tasks[i]?.options.splice(Number(optionIndex), 1).length === 1;
    return removed ? undefined : noop(['tasks', i]);
  }
  const refusal = stillUsed(draft, section, i);
  if (refusal) return refusal;
  const key = z.enum(['missions', 'contexts', 'tasks', 'roles']).parse(section);
  return draft[key].splice(i, 1).length === 1 ? undefined : noop([key, i]);
}

const adders = {
  missions: (draft: HeroContent) => {
    draft.missions.push({ id: randomUUID(), phase: 'discovery', title: '', intro: '' });
  },
  contexts: (draft: HeroContent) => {
    draft.contexts.push({ id: randomUUID(), name: '' });
  },
  roles: (draft: HeroContent) => {
    const role = roles.find((r) => !draft.roles.some((entry) => entry.role === r));
    if (role) draft.roles.push({ role, nextStep: '', offer: '' });
  },
  tasks: (draft: HeroContent) => {
    const missionId = draft.missions[0]?.id;
    if (!missionId) return;
    draft.tasks.push({
      id: randomUUID(),
      missionId,
      role: roles[0],
      dimension: 'interest',
      text: '',
      options: [option(), option()],
    });
  },
};

function addOption(draft: HeroContent, index: number): Refusal | undefined {
  const options = draft.tasks[index]?.options;
  if (!options) return noop(['tasks', index]);
  if (options.length >= MAX_ITEMS) return tooMany(['tasks', index]);
  options.push(option());
  return undefined;
}

// Hinzufügen und Entfernen ändern nur das Formular. Erst Speichern oder Veröffentlichen schreibt in die DB.
function changeRows(draft: HeroContent, intent: string): Refusal | undefined {
  if (intent.startsWith('remove.')) return removeRow(draft, intent);
  if (intent.startsWith('tasks.')) return addOption(draft, Number(intent.split('.')[1]));
  const key = z.enum(['missions', 'contexts', 'tasks', 'roles']).parse(intent);
  if (draft[key].length >= MAX_ITEMS) return tooMany([key]);
  if (key === 'tasks' && !draft.missions.length) return refuse(['tasks'], 'Lege zuerst eine Mission an.');
  const before = draft[key].length;
  adders[key](draft);
  return draft[key].length > before ? undefined : noop([key]);
}

function omitInactiveFields(draft: HeroContent) {
  // Die Felder für Kompetenz bleiben beim Wechsel der Dimension im HTML-Formular, gehören dann aber nicht zur Aufgabe.
  for (const task of draft.tasks) {
    if (task.dimension !== 'competence') {
      delete task.feedback;
      delete task.contextId;
    }
  }
}

const invalid = { success: false, issues: [{ path: [], message: 'Ungültige Formularfelder oder Aktion.' }] } as const;

export function parseEditor(form: FormData) {
  const fields = fieldsOf(form);
  const intent = Intent.safeParse(fields?.get('intent'));
  if (!fields || !intent.success) return invalid;
  fields.delete('intent');
  const parsed = readDraft(fields);
  if (fields.size) return invalid;
  if (!parsed.success) return { success: false, issues: parsed.error.issues } as const;
  const draft = parsed.data;
  omitInactiveFields(draft);
  if (intent.data !== 'save' && intent.data !== 'publish') {
    const refusal = changeRows(draft, intent.data);
    if (refusal) return { success: false, issues: [refusal], draft } as const;
    if (!HeroDraft.safeParse(draft).success) return invalid;
  }
  return { success: true, draft, intent: intent.data } as const;
}
