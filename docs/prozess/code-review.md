# Code-Review

> Status: **Freigegeben** am 2026-11-05 · Stand: 2026-12-18 (Review mit Sol, Qwen nicht mehr im Review, Teststand bei V, Review nach Klasse und Merge im Auftrag, Review je PR-Gruppe, Merge nur auf geprüftem Head, zweite Meinung bei Risiko-PRs); 2026-12-05 (kein Auto-Merge für PRs, die veröffentlichen); 2026-11-19 (Hinweis Abnahme auf `main` bis Phase S)
> Verbindlich über `CONSTITUTION.md`, Abschnitt „Verbindliche Prozesse“. Gilt für jeden PR und für SDD-Stufe 4 (Verify).

## Ziel

Ein Review stellt sicher, dass ein PR **genau das** tut, was Spec und Task verlangen, und dabei keine Constitution-Regel verletzt. Weil der Inhaber den Code nicht selbst liest, ist das Review so aufgebaut, dass er die **Ergebnisse** beurteilen kann, nicht den Code.

## Drei Ebenen

| Ebene          | Wer                                                               | Was                                                                 | Ergebnis                                                                              |
| -------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1. Automatisch | CI                                                                | Lint, Typecheck, Tests, Secret-Scan, Code-Qualität (XV), Spec-Check | grün/rot – rot blockiert immer                                                        |
| 2. KI-Review   | Review-Modell laut `modelle.md` mit Prüfanweisung `code-reviewer` | die Checkliste unten                                                | Befundliste mit Schweregrad als Review-Datei (siehe unten)                            |
| 3. Mensch      | Inhaber                                                           | Zusammenfassung, Blocker, Verhalten auf int                         | Abnahme und prod-Freigabe beim Release (`release.md`); bis Phase S Abnahme auf `main` |

### Review nach Klasse

- **In jeder Klasse** prüft das Review-Modell aus der persönlichen `modelle.md` (derzeit GPT-6.2 Sol über Codex) in einer frischen Sitzung nach der Prüfanweisung `.claude/agents/code-reviewer.md`. Ist es nicht verfügbar oder sein Kontingent erschöpft, prüft der Agent `code-reviewer` mit Claude. Bei M genügt die PR-Beschreibung mit Diff als fachliche Grundlage.
- **Daten vor Modell:** Muss das Review Secrets oder sensible Daten sehen, gilt die Datenregel aus `sdd-ablauf.md` („Modellwahl“): Es prüft nur ein lokales Modell, sonst wird der Inhaber gefragt.
- Sol erkannte im Blindtest vom 2026-12-18 von 24 bekannten Blocker-Befunden 9 als rot, Sonnet 3, Astra 2 (Change `2026-12-18-review-sol`).
- Qwen 4 lokal prüft regulär nicht mehr mit, nur noch, wenn die Datenregel ein lokales Modell verlangt. Im Blindtest vom 2026-12-18 erkannte es auch mit Werkzeugen nur 1 von 24 bekannten Blocker-Befunden als rot (Change `2026-12-18-qwen-review-raus`).

Die Trennung bei Ebene 2 ist wichtig: Wer den Code geschrieben hat, übersieht die eigenen Annahmen. Deshalb gilt für den Agent:

- Er startet ohne den Gesprächsverlauf der schreibenden Sitzung.
- Er bekommt **nur** Branch/PR und Vorhaben genannt und liest Spec, Plan, Tasks und Diff selbst. Wertungen des Aufrufers („ist eigentlich fertig“) ignoriert er.
- Er arbeitet nur lesend und ändert nichts.
- Behoben werden die Befunde von der Sitzung, die den PR abschließt (bei Klasse K und M: von der schreibenden Sitzung). Danach läuft das Review erneut.
- Hat ein anderes Modell den Code geschrieben, ist das erwünscht: Ein anderes Modell übersieht andere Dinge. Bei Risiko-PRs (Auth, Datenverlust, Migrationen, Nebenläufigkeit) ist zusätzlich eine zweite Meinung durch ein anderes Modell möglich (`sdd-ablauf.md`, „Modellwahl“).

### Wo das Review landet

Die aufrufende Sitzung führt die Ergebnisse zusammen. Sie erhält alle Befunde im Wortlaut mit Modellangabe und ergänzt jeweils eine Zeile zur Umsetzung oder begründeten Entscheidung. Ein offener 🔴 blockiert, bei zweiter Meinung aus jeder der Prüfungen. Auch ohne Befunde bleiben Urteil und Checkliste stehen.

```md
## Review <PR, Head> · ✅ mergebar / ❌ blockiert

- <🔴/🟡/🔵> <Modell> · <Datei:Zeile> · <Problem mit Fehlerfall> → <Vorschlag>
  Umsetzung: <Änderung oder Entscheidung>

Checkliste 1–12: ✅ außer <Nr. mit Befund oder – für nicht relevant, bei zweiter Meinung je Modell>
```

| Klasse (`aenderungsklassen.md`) | Ablage                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| V – Vorhaben                    | `specs/NN-name/reviews/PR-xx.md` je PR-Gruppe (bei mehreren Durchläufen: `PR-xx-2.md` …; ältere Vorhaben: `T-xx.md`) |
| K – Kleine Änderung             | Abschnitt „Review“ der Change-Seite in `changes/`                                                                    |
| M – Mini                        | Zusammenfassung in der PR-Beschreibung                                                                               |

So kann die Retro die Reviews auswerten (z. B. „welche Befunde kamen wiederholt?“).

### Später: Review per GitHub Action

Vorerst nicht nötig, weil der Agent fest im SDD-Ablauf und in `/change` eingeplant ist. Einführen, sobald einer dieser Fälle eintritt:

- mehrere Personen arbeiten im Repo, oder jemand arbeitet ohne KI,
- PRs entstehen ohne Claude-Sitzung (z. B. über die GitHub-Weboberfläche),
- die Retro zeigt, dass ein Review lokal ausgelassen wurde.

## Checkliste (Ebene 2, wird vom Agent abgearbeitet)

| #   | Prüfpunkt                                                                                                                                                                                     | Artikel       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| 1   | **Auftrag:** Jede Änderung gehört zu einer Task/einem AK. Nichts darüber hinaus, nichts fehlt.                                                                                                | I, XV         |
| 2   | **Korrektheit:** Logik, Randfälle, leere/ungültige Eingaben, Fehlerpfade                                                                                                                      | II, XVI       |
| 3   | **Tests:** decken das AK ab, prüfen Verhalten statt Implementierung, wurden nicht abgeschwächt. Bei V zusätzlich den Teststand prüfen (siehe unten).                                          | II            |
| 4   | **Eingaben:** alles von außen (inkl. KI-Antworten) wird per Schema validiert                                                                                                                  | VII           |
| 5   | **Sicherheit:** keine Secrets, Rechteprüfung vorhanden, Least Privilege, nichts Admin-artiges öffentlich; im öffentlichen Repo nichts aus der Liste „Öffentlich vs. intern“ (`governance.md`) | VI, VII, VIII |
| 6   | **Datenschutz:** personenbezogene Daten nur zweckgebunden, nicht in Logs, Dienstleister erfasst                                                                                               | VIII          |
| 7   | **Mensch im Loop:** KI-Ausgaben an Kunden/Öffentlichkeit nur nach Freigabe, Kostenlimit gesetzt                                                                                               | IX            |
| 8   | **Zerstörerisches:** Löschende Migrationen, `destroy`, Daten-Löschungen sind markiert und freigegeben                                                                                         | V             |
| 9   | **Code-Qualität:** kein toter Code, klare Modulgrenzen, lesbar, Überflüssiges entfernt                                                                                                        | XV            |
| 10  | **Abhängigkeiten:** neue Pakete begründet, gepflegt, Lizenz passt                                                                                                                             | XI            |
| 11  | **Fehler:** nichts verschluckt, Logs ohne sensible Daten, kritische Fehler melden sich                                                                                                        | XVI           |
| 12  | **Doku:** Specs, Doku und Runbooks im selben PR aktualisiert                                                                                                                                  | XII           |

## Schweregrade

| Grad           | Bedeutung                                                                 | Folge                                              |
| -------------- | ------------------------------------------------------------------------- | -------------------------------------------------- |
| 🔴 **Blocker** | Fehlverhalten, Sicherheits- oder Datenschutzproblem, Constitution-Verstoß | muss vor dem Merge behoben werden                  |
| 🟡 **Sollte**  | Qualitätsmangel ohne akutes Risiko                                        | im selben PR beheben oder als Issue mit Begründung |
| 🔵 **Hinweis** | Geschmack, kleine Verbesserung                                            | optional                                           |

Jeder Befund nennt **Datei/Zeile** und einen **konkreten Fehlerfall** („bei Eingabe X passiert Y“). Befunde ohne Beleg zählen nicht.

### Prüfpunkt 3 bei V

Für Gruppen nach „Abnahmetests zuerst“ prüfe anhand der Historie und `tasks.md`, dass der Testcommit vor der Umsetzung liegt, alle AKs zugeordnet sind und andere Modelle umgesetzt haben. Vergleiche im Checkout des geprüften Heads alle zugeordneten Dateien mit `git diff <test-commit> -- <testdateien>`. Prüfe auch alle Commits dazwischen auf Änderungen durch die Umsetzung. Bei einer Korrektur durch den Testautor prüfe den Diff gegen den ursprünglichen Stand und die AK-Begründung. Gegen den letzten zulässigen Teststand muss der Diff leer sein. Fehlende Nachweise, Eingriffe der Umsetzung oder umgangene Tests sind 🔴.

## Merge-Regel

Gilt nach `docs/prozess/release.md`. Kurz:

- **Nach `main` (= dev):** automatisch, wenn die CI auf genau dem geprüften Head grün ist (`gh pr merge --match-head-commit <sha>`), das Review keine offenen 🔴-Befunde hat und bei Klasse K die Change-Seite freigegeben ist. Der Agent fasst den PR vor dem Merge für den Inhaber kurz zusammen und mergt selbst. Das gilt auch für Constitution und Prozesse nach Freigabe im Chat (`governance.md`).
- **Was veröffentlicht oder künftige Veröffentlichungen prägt** (z. B. ein Post, die öffentliche Ablage eines Posts, ein Styleguide für KI-Texte): mergt nur der Inhaber, auch bei grüner CI. Der Agent schaltet dafür kein Auto-Merge ein und mergt solche PRs nicht selbst; der Merge auf `main` gilt als Abnahme (Constitution IX).
- **Nach prod:** nur über `/release` mit Abnahme auf int und Freigabe des Inhabers.

## Was der Inhaber prüft (Ebene 3)

Ohne Code zu lesen:

- Passt die **Zusammenfassung** des PRs zur Task?
- Sind alle 🔴 erledigt, sind die 🟡 sinnvoll entschieden?
- **Verhalten:** Funktioniert es in der Vorschau oder Demo so, wie die Spec es beschreibt?
- Bei 🔴 in Sicherheit, Datenschutz oder Löschungen: Erklärung in einfachen Worten verlangen.
