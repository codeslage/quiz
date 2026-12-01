// Projekt-Ergänzung zu den CWK-Einstellungen: Astro-Dateien formatieren (runbook neues-projekt.md, Abschnitt 4).
export default {
  plugins: ['prettier-plugin-astro'],
  overrides: [{ files: '*.astro', options: { parser: 'astro' } }],
};
