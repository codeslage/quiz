import astro from 'eslint-plugin-astro';

// Projekt-Ergänzung zu den CWK-Regeln (Runbook neues-projekt.md in werkstatt, Abschnitt 4): Astro und die
// erlaubten Import-Richtungen in src/ (Plan 01 und 02, Bausteine & Struktur). Zyklen prüft dependency-cruiser.
// Je Datei gilt nur der letzte passende Block für no-restricted-imports; die Blöcke für AI Heroes wiederholen
// deshalb die Muster ihrer Schicht.
const layers = {
  domain: ['server', 'db', 'pages', 'components', 'client'],
  client: ['server', 'db', 'pages', 'components'],
  components: ['server', 'db', 'pages', 'client'],
  db: ['server', 'pages', 'components', 'client'],
  server: ['pages', 'components', 'client'],
  pages: ['db'],
};

const layerPatterns = (layer) =>
  layers[layer].map((folder) => ({
    group: [`**/${folder}/**`, `../${folder}/*`],
    message: `Import aus src/${folder} ist hier nicht erlaubt (Plan 01).`,
  }));

const restrict = (layer, ...extra) => ({
  'no-restricted-imports': ['error', { patterns: [...layerPatterns(layer), ...extra] }],
});

// AI Heroes ist ein eigener Bereich (ADR 0005, AK-35): keine Importe zwischen Heroes und den Quiz-Modulen.
// Erlaubt bleiben Module neben der Datei (./) und alles unter einem Ordner heroes/.
const quizModules = {
  domain: ['content', 'scoring', 'aggregate', 'submission'],
  server: ['quizzes', 'groups', 'runs', 'compare'],
};
const quizModuleNames = Object.values(quizModules).flat().join('|');
const noQuiz = {
  regex: `^(?!\\./)(?:.*/)?(?<!heroes/)(?:${quizModuleNames})(?:\\.ts)?$`,
  message: 'AI Heroes importiert keine Quiz-Module (Plan 02, ADR 0005).',
};
const noHeroes = {
  regex: '(?:^|/)heroes/',
  message: 'Quiz-Module importieren nichts aus AI Heroes (Plan 02, ADR 0005).',
};
// AK-20: Der Bericht erreicht keine Kontaktdaten und umgekehrt. Der Bericht entsteht beim Archivieren in
// groups.ts (Review PR-08a), deshalb gilt die Grenze für reports.ts und groups.ts.
const noSibling = (...names) => ({
  regex: `(?:^|/)(?:${names.join('|')})(?:\\.ts)?$`,
  message: 'Berichte und Kontakte von AI Heroes bleiben getrennt (AK-20).',
});

export default [
  { ignores: ['.astro/**', 'dist/**', 'playwright-report/**', 'test-results/**'] },
  ...astro.configs.recommended,
  // Quiz-Seite: Außerhalb der heroes/-Ordner importiert nichts aus AI Heroes (Review T-09, Befund 2). Einzige
  // Ausnahme ist src/start.ts, das beim Start alle Bereiche zusammensteckt.
  ...Object.keys(layers).map((layer) => ({
    files: [`src/${layer}/**`],
    ignores: [`src/${layer}/**/heroes/**`],
    rules: restrict(layer, noHeroes),
  })),
  {
    files: ['src/*.ts', 'src/layouts/**'],
    ignores: ['src/start.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [noHeroes] }] },
  },
  ...['domain', 'client', 'server', 'pages'].map((layer) => ({
    files: [`src/${layer}/**/heroes/**`],
    rules: restrict(layer, noQuiz),
  })),
  {
    files: ['src/server/heroes/reports.ts', 'src/server/heroes/groups.ts'],
    rules: restrict('server', noQuiz, noSibling('contacts')),
  },
  { files: ['src/server/heroes/contacts.ts'], rules: restrict('server', noQuiz, noSibling('reports', 'groups')) },
  // AK-22: Inhalte nie als HTML ausgeben. `no-restricted-syntax` ist im CWK belegt, deshalb Eigenschaften.
  {
    files: ['src/**/*.ts', 'src/**/*.astro'],
    rules: {
      'astro/no-set-html-directive': 'error',
      'no-restricted-properties': [
        'error',
        ...['innerHTML', 'outerHTML', 'insertAdjacentHTML'].map((property) => ({
          property,
          message: 'Kein HTML aus Strings (AK-22): el() aus src/client/dom.ts oder textContent nutzen.',
        })),
      ],
    },
  },
];
