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
