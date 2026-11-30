import astro from 'eslint-plugin-astro';

// Projekt-Ergänzung zu den CWK-Regeln (runbook neues-projekt.md, Abschnitt 4): Astro und die erlaubten
// Import-Richtungen in src/ (Plan 01, Bausteine & Struktur). Zyklen prüft dependency-cruiser.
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
  { files: ['src/client/**', 'src/components/**'], rules: forbid('server', 'db', 'pages') },
  { files: ['src/db/**'], rules: forbid('pages', 'components', 'client') },
  { files: ['src/server/**'], rules: forbid('pages', 'components', 'client') },
];
