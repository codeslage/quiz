## Review PR-8a (feature/ai-heroes-8a), Head `816608f` · ✅ mergebar

> Reviewer: `code-reviewer`, Claude Opus 5.5 in frischem Kontext, 2026-12-19. Abnahmetests: Sonnet 5.5 (`7fa1f2c`, `21b0f26`), Umsetzung: GPT-6.3 Astra (`d7cc780`, `66864aa`, `06f09fa`, `816608f`). Befunde gekürzt; Nachtrag am Ende.

Befunde: 0 🔴, 1 🟡, 2 🔵. Lokal grün: Unit 328, Integration 195, E2E (Gruppen, Admin, Demo) 22, Lint, Typecheck, knip, Format.

| #   | Grad | Stelle                                                       | Befund                                                                                                                                                                |
| --- | ---- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 🟡   | `groups.ts:9-13, 102-124`, `eslint.project.js:66-67`, `plan.md:57, 68` | Der Bericht entsteht in `archiveGroup` in `groups.ts`; die Importgrenze zu `contacts.ts` (AK-20) gilt aber nur für `reports.ts`. Ein Import zwischen `groups.ts` und `contacts.ts` bliebe unbemerkt. |
| 2   | 🔵   | `groups.int.test.ts:109-129`                                 | Nur die Reihenfolge „Archivieren hält die Sperre, Abschluss wartet“ ist getestet, nicht „Abschluss hält die Sperre, Archivieren wartet und zählt ihn mit“ (Code ist richtig). |
| 3   | 🔵   | `tasks.md:131`                                               | T-32 nennt für `report.ts` noch den Hinweis zu Selbstauskünften, der laut Vertrag nicht im Berichtsobjekt steht.                                                      |

Belege des Reviewers: Abnahmetests seit `21b0f26` unverändert; Reihenfolge Vertrag → Tests → Teststand → Umsetzung eingehalten, verschiedene Modelle. Bericht nur aus Discovery-Zellen und Erstspielen, Mindestzahl, Zellgrenze mit Gegenunterdrückung, Rundung (alle Vertragsbeispiele nachgerechnet). Archivieren mit bedingtem `UPDATE … WHERE closed_at IS NULL` in einer Transaktion mit Bericht und Löschen der Zähler; höchstens ein Bericht (Primärschlüssel); alter Code nach Linkwechsel 404, auch für laufende Abschlüsse; Version bleibt gebunden; Zugang, strikte Schemas, Logs ohne Inhalte, nur `example.org`-Adressen.

## Nachtrag der Sitzung (Opus 5.5, 2026-12-19)

- **Befund 1:** behoben. Die Grenze gilt jetzt für `reports.ts` und `groups.ts` gegenüber `contacts.ts` und umgekehrt; zwei neue Proben in `lint-rules.test.ts` (vorher rot). Plan-Struktur und Text angepasst.
- **Befund 2:** offen, vorgemerkt als Ergänzung in Schritt 8b (gleiche Datei).
- **Befund 3:** behoben, T-32 an Vertrag und Plan angeglichen.
