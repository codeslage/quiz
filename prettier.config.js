import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Gemeinsame Formatierung (AK-30). Einrückung und Zeilenenden kommen aus .editorconfig. */
const shared = {
  printWidth: 120,
  singleQuote: true,
  trailingComma: 'all',
  // Fließtext in Markdown nicht neu umbrechen: Specs und Protokolle behalten ihre Zeilen.
  proseWrap: 'preserve',
};

// Projekt-Ergänzung (optional): prettier.project.js neben dieser Datei darf nur `plugins` und `overrides`
// beitragen. Gemeinsame Einstellungen werden aus den overrides entfernt und gelten damit immer
// (Change 2026-11-27-cwk-projekt-ergaenzung).
const projectFile = join(import.meta.dirname, 'prettier.project.js');
const project = existsSync(projectFile) ? (await import(pathToFileURL(projectFile).href)).default : {};

const withoutShared = (options = {}) =>
  Object.fromEntries(Object.entries(options).filter(([key]) => !Object.hasOwn(shared, key)));

export default {
  ...(project.plugins ? { plugins: project.plugins } : {}),
  ...(project.overrides
    ? { overrides: project.overrides.map((override) => ({ ...override, options: withoutShared(override.options) })) }
    : {}),
  ...shared,
};
