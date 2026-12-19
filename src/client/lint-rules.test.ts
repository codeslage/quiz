import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// AK-22: Die Lint-Regeln verbieten HTML aus Strings in Browser-Skripten und Astro-Seiten (Gegenprobe zu T-09).
const eslint = new ESLint();

async function ruleIds(code: string, file: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: file });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'parse');
}

describe('Verbot von HTML aus Strings', () => {
  it.each(['innerHTML', 'outerHTML'])('meldet %s in src/client', async (property) => {
    expect(
      await ruleIds(`export const f = (n: HTMLElement, t: string) => { n.${property} = t; };\n`, 'src/client/probe.ts'),
    ).toContain('no-restricted-properties');
  });

  it('meldet insertAdjacentHTML', async () => {
    expect(
      await ruleIds(
        "export const f = (n: HTMLElement, t: string) => n.insertAdjacentHTML('beforeend', t);\n",
        'src/client/probe.ts',
      ),
    ).toContain('no-restricted-properties');
  });

  it('meldet set:html in Astro-Seiten', async () => {
    expect(await ruleIds('---\nconst t = "x";\n---\n<div set:html={t} />\n', 'src/pages/probe.astro')).toContain(
      'astro/no-set-html-directive',
    );
  });

  it('lässt textContent zu', async () => {
    expect(
      await ruleIds('export const f = (n: HTMLElement, t: string) => { n.textContent = t; };\n', 'src/client/probe.ts'),
    ).toEqual([]);
  });
});

// AK-35, AK-20: AI Heroes und Quiz importieren nichts voneinander, Bericht und Kontakte bleiben getrennt (Plan 02,
// Bausteine & Struktur). Je Grenze meldet ESLint einen Verstoß; erlaubte Importe bleiben frei.
async function restrictsImport(file: string, source: string): Promise<boolean> {
  const code = `import { probe } from '${source}';\nconst used = probe;\n`;
  const text = file.endsWith('.astro') ? `---\n${code}---\n<p>{used}</p>\n` : `${code}export { used };\n`;
  return (await ruleIds(text, file)).includes('no-restricted-imports');
}

describe('Importgrenzen von AI Heroes', () => {
  it.each([
    ['src/domain/heroes/probe.ts', '../content.ts'],
    ['src/domain/heroes/probe.ts', '../scoring.ts'],
    ['src/domain/heroes/probe.ts', '../aggregate.ts'],
    ['src/domain/heroes/probe.ts', '../submission.ts'],
    ['src/server/heroes/probe.ts', '../../domain/content.ts'],
    ['src/server/heroes/probe.ts', '../quizzes.ts'],
    ['src/server/heroes/probe.ts', '../groups.ts'],
    ['src/server/heroes/probe.ts', '../runs.ts'],
    ['src/server/heroes/probe.ts', '../compare.ts'],
    ['src/pages/heroes/probe.astro', '../../server/groups.ts'],
    ['src/pages/api/heroes/probe.ts', '../../../server/runs.ts'],
    ['src/client/heroes/probe.ts', '../../domain/scoring.ts'],
  ])('meldet in %s den Import von %s (Heroes → Quiz)', async (file, source) => {
    expect(await restrictsImport(file, source)).toBe(true);
  });

  it.each([
    ['src/domain/content.ts', './heroes/content.ts'],
    ['src/domain/scoring.ts', './heroes/engine.ts'],
    ['src/domain/aggregate.test.ts', './heroes/card.ts'],
    ['src/domain/submission.ts', './heroes/ruleset.ts'],
    ['src/server/quizzes.ts', './heroes/content.ts'],
    ['src/server/groups.ts', '../domain/heroes/engine.ts'],
    ['src/server/runs.ts', './heroes/play.ts'],
    ['src/server/compare.ts', './heroes/reports.ts'],
    ['src/client/play.ts', '../domain/heroes/engine.ts'],
    ['src/pages/q/probe.astro', '../../server/heroes/content.ts'],
    ['src/pages/api/runs.ts', '../../server/heroes/demo.ts'],
    ['src/components/probe.astro', '../domain/heroes/card.ts'],
    ['src/middleware.ts', './server/heroes/content.ts'],
    ['src/layouts/Base.astro', '../domain/heroes/ruleset.ts'],
  ])('meldet in %s den Import von %s (Quiz → Heroes)', async (file, source) => {
    expect(await restrictsImport(file, source)).toBe(true);
  });
});

describe('Importgrenzen innerhalb von AI Heroes', () => {
  it.each([
    ['src/server/heroes/reports.ts', './contacts.ts'],
    ['src/server/heroes/contacts.ts', './reports.ts'],
    ['src/server/heroes/groups.ts', './contacts.ts'],
    ['src/server/heroes/contacts.ts', './groups.ts'],
  ])('meldet in %s den Import von %s (Bericht ↔ Kontakte)', async (file, source) => {
    expect(await restrictsImport(file, source)).toBe(true);
  });

  it('behält in Heroes-Dateien die Richtungen der Schichten', async () => {
    expect(await restrictsImport('src/domain/heroes/probe.ts', '../../server/log.ts')).toBe(true);
    expect(await restrictsImport('src/server/heroes/reports.ts', '../../client/dom.ts')).toBe(true);
    expect(await restrictsImport('src/server/groups.ts', '../client/dom.ts')).toBe(true);
  });

  it.each([
    ['src/domain/heroes/probe.ts', './content.ts'],
    ['src/server/heroes/probe.ts', '../../domain/heroes/content.ts'],
    ['src/server/heroes/probe.ts', './groups.ts'],
    ['src/server/heroes/probe.ts', '../log.ts'],
    ['src/server/heroes/reports.ts', '../../domain/heroes/report.ts'],
    ['src/server/heroes/contacts.ts', '../../db/schema.ts'],
    ['src/server/runs.ts', './log.ts'],
    ['src/start.ts', './server/heroes/demo.ts'],
  ])('lässt in %s den Import von %s zu', async (file, source) => {
    expect(await restrictsImport(file, source)).toBe(false);
  });
});
