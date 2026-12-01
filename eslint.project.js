import astro from 'eslint-plugin-astro';

// Projekt-Ergänzung zu den CWK-Regeln (Runbook neues-projekt.md in werkstatt, Abschnitt 4): Astro und die
// erlaubten Import-Richtungen in src/ (Plan 01, Bausteine & Struktur). Zyklen prüft dependency-cruiser.
const forbid = (...folders) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: folders.map((folder) => ({
        group: [`**/${folder}/**`, `../${folder}/*`],
        message: `Import aus src/${folder} ist hier nicht erlaubt (Plan 01).`,
      })),
    },
  ],
});

export default [
  { ignores: ['.astro/**', 'dist/**', 'playwright-report/**', 'test-results/**'] },
  ...astro.configs.recommended,
  { files: ['src/domain/**'], rules: forbid('server', 'db', 'pages', 'components', 'client') },
  { files: ['src/client/**'], rules: forbid('server', 'db', 'pages', 'components') },
  { files: ['src/components/**'], rules: forbid('server', 'db', 'pages', 'client') },
  { files: ['src/db/**'], rules: forbid('server', 'pages', 'components', 'client') },
  { files: ['src/server/**'], rules: forbid('pages', 'components', 'client') },
  { files: ['src/pages/**'], rules: forbid('db') },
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
