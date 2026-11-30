import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Grenzwerte nach Artikel XV. Änderungen nur per ADR (Plan 04-fundament, Risiken).
const MAX_COMPLEXITY = 10;
const MAX_DEPTH = 3;
const MAX_FUNCTION_LINES = 50;
const MAX_FILE_LINES = 300;

// Projekt-Ergänzung (optional, z. B. Plugins oder zusätzliche Verbote): eslint.project.js neben dieser Datei,
// Default-Export ist eine Liste von Konfigurationsobjekten. Der Block mit den Grenzwerten steht danach und gilt
// deshalb immer (Change 2026-11-27-cwk-projekt-ergaenzung).
const projectFile = join(import.meta.dirname, 'eslint.project.js');
const project = existsSync(projectFile) ? (await import(pathToFileURL(projectFile).href)).default : [];

// no-restricted-syntax ist im Block mit den Grenzwerten belegt. Ein Projektwert würde dort still ersetzt und
// wirkte nicht; deshalb bricht das Laden sichtbar ab (Artikel XVI).
if (project.some((config) => config.rules && 'no-restricted-syntax' in config.rules)) {
  throw new Error(
    'eslint.project.js: no-restricted-syntax ist im CWK belegt und würde überschrieben. ' +
      'Verbote mit no-restricted-properties, no-restricted-imports oder einem Plugin formulieren.',
  );
}

export default defineConfig(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  ...project,
  {
    rules: {
      complexity: ['error', MAX_COMPLEXITY],
      'max-depth': ['error', MAX_DEPTH],
      'max-lines-per-function': ['error', { max: MAX_FUNCTION_LINES, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: MAX_FILE_LINES, skipBlankLines: true, skipComments: true }],
      // Kein „später“ im Code: offene Punkte gehören in Tasks oder Issues.
      'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'xxx'], location: 'anywhere' }],
      // Artikel XVI: kein Fehler wird still verschluckt – auch nicht hinter einem Kommentar.
      'no-empty': ['error', { allowEmptyCatch: false }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CatchClause > BlockStatement[body.length=0]',
          message: 'Leerer catch-Block: Fehler behandeln oder mit Kontext weiterreichen (Artikel XVI).',
        },
      ],
    },
  },
);
