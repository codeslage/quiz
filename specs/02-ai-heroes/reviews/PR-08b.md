## Review PR-8b, 8c7189f · ✅ mergebar

- 🟡 Claude Opus 5.5 · specs/02-ai-heroes/tasks.md:144–151 · Doku zu Schritt 8b fehlt im PR: T-34/T-35 noch ⬜ ohne Ist, Testkorrektur `8c7189f` nicht vermerkt, Testspalte nennt das nicht vorhandene `e2e/heroes-report.spec.ts` (abgedeckt durch `heroes-bericht-acceptance.spec.ts`, `heroes-loeschen-acceptance.spec.ts`, `reports.int.test.ts`, `groups.int.test.ts`). → Status und Ist setzen, Testdateien richtigstellen, Korrektur mit Begründung eintragen.
  Umsetzung: erledigt; T-34/T-35 ✅ mit Ist, Testdateien richtiggestellt, Korrektur unter „Abnahmetests Schritt 8b“ begründet, Zeit in `zeiten.md`.
- 🔵 Claude Opus 5.5 · src/server/heroes/groups.ts:164–175 · Nach dem endgültigen Löschen einer Gruppe steht nichts im Log (anders als beim Kontakt, `contacts.ts:179`). → bei Erfolg `log.info('heroes group deleted', { route: 'group admin' })` ohne Inhalte.
  Umsetzung: erledigt, Log-Zeile ohne ID und Inhalte.
- 🔵 Claude Opus 5.5 · src/pages/heroes/admin/groups/[id]/report.astro:376–386 · Nach „Freigeben“ wird die Seite aus der POST-Antwort gerendert; F5 mit erneutem Senden erzeugt still einen neuen Token, der weitergegebene Link wird 404. → Hinweis „Seite nicht neu laden“ oder Umleitung.
  Umsetzung: Hinweis ergänzt („… lade die Seite nicht neu: Erneutes Senden erzeugt einen neuen Link.“); KI-Text, vorab freigegeben, Überarbeitung offen.

Checkliste 1–12: ✅ außer 12 (🟡, behoben), 7 –, 10 – (keine neuen Pakete)

Geprüfte Schwerpunkte ohne Befund: Token nur als SHA-256-Hash, Klartext einmalig mit `Cache-Control: no-store`; einheitliche 404 (Format, unbekannt, alt, vor Freigabe, gelöscht); `Referrer-Policy: no-referrer` auch bei 404; keine Hero-Einstufungen oder Kontaktdaten im Bericht; Freigabesperre in einer Transaktion mit `FOR UPDATE`; Kaskade beim Löschen über Fremdschlüssel; strenge Bestätigung ohne Trimmen; Abschluss gegen Archivieren über Zeilensperre (neuer Test mit `pg_blocking_pids`); kein toter Code.

Teststand (Prüfpunkt 3): Abnahmetests `127ae71` (Sonnet) vor Umsetzung `ac43ff1` (Astra); einzige Änderung an Abnahmedateien ist die begründete, strengere Korrektur `8c7189f`, keine Assertion entfernt.
