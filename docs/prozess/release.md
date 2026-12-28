# Branches, Umgebungen & Releases

> Status: **Freigegeben** am 2026-11-05 · Stand: 2026-12-27 (private Repos ohne Branch-Schutz); 2026-12-18 (Review nach Klasse und Merge im Auftrag, Merge nur auf geprüftem Head, Merge statt Rebase bei offenem PR, Reihenfolge bei Pflicht-Checks; Retro 06); 2026-12-05 (kein Auto-Merge für PRs, die veröffentlichen); 2026-11-19 (Hinweis „Verify ohne int“); 2026-11-18 (Dependabot-Sammeleintrag vor Freigabe 1)
> Verbindlich über `CONSTITUTION.md`, Artikel III, V und X. Änderungen nach `docs/prozess/governance.md`.

## Auf einen Blick

```
feature/…  ──PR──▶  main  ──auto──▶  dev
                     │
                     └─ Tag vX.Y.Z ─▶ Image (einmal gebaut)
                                        │
                                        ├─▶ int   (Abnahme, Tests)
                                        │
                                        └─▶ prod  (nur nach Freigabe)

hotfix/… (vom prod-Tag) ──▶ Tag vX.Y.Z+1 ──▶ int ──▶ prod
                       └──▶ derselbe Fix zurück nach main
```

## Branches

| Branch               | Zweck                                                       | Lebensdauer                      |
| -------------------- | ----------------------------------------------------------- | -------------------------------- |
| `main`               | einziger dauerhafter Branch; Stand von **dev**              | dauerhaft, geschützt             |
| `feature/<kurzname>` | Arbeit an einer Task, einem Change oder einer Mini-Änderung | bis zum Merge                    |
| `hotfix/<kurzname>`  | Fix für prod, wenn `main` nicht releasefähig ist            | bis zum Merge zurück nach `main` |

Einen Branch mit offenem PR aktualisiert man per Merge von `main`, nicht per Rebase: Ein Rebase bräuchte danach einen Force-Push (Artikel V).

Es gibt **keine** Branches `dev`, `int` oder `prod`. Umgebungen werden über **Tags und Images** befüllt, nicht über Merges.

## Umgebungen

| Umgebung | Inhalt                      | Wie kommt etwas hin?                                                         | Zugriff                                                | Daten                                   |
| -------- | --------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------- |
| **dev**  | aktueller `main`            | automatisch bei jedem Merge                                                  | Inhaber (Cloudflare Access)                            | Seed-/Testdaten                         |
| **int**  | Release-Kandidat (Tag)      | `/release`; wird dafür **eingeschaltet** und danach wieder **ausgeschaltet** | Inhaber, später eingeladene Tester (Cloudflare Access) | Seed-/Testdaten, nie Echtdaten aus prod |
| **prod** | freigegebenes Release (Tag) | `/release` nach Freigabe                                                     | öffentlich (soweit die App es vorsieht)                | Echtdaten                               |

- Alle drei laufen als getrennte Coolify-Umgebungen auf derselben VM, mit Ressourcen-Limits, damit dev und int prod nicht ausbremsen.
- int und prod nutzen **dasselbe Image** (gleicher Digest) und dieselbe Konfigurationsstruktur; nur Secrets, Domains und Daten unterscheiden sich.
- Der vollständige Neuaufbau der Infrastruktur (AK-6 in Phase 1) wird separat und seltener getestet.

## Merge-Regel nach `main` (= dev)

Ein PR wird **automatisch** gemergt und nach dev deployt, wenn:

1. die CI grün ist,
2. das Review nach Klasse (`code-review.md`) keine offenen 🔴-Befunde hat,
3. bei Klasse K die Change-Seite freigegeben ist.

Der Agent fasst den PR kurz für den Inhaber zusammen und mergt selbst. Gemergt wird nur der geprüfte Stand: Der Pflicht-Check ist auf **genau diesem Head** grün (`gh pr checks`), der Merge nennt ihn (`gh pr merge --match-head-commit <sha>`). „CI grün“ für einen älteren Head zählt nicht.

**Private Repos ohne Branch-Schutz** (Artikel III): GitHub kann dort keinen Pflicht-Check erzwingen. Diese Regel gilt nur, solange der Inhaber als einzige Person Schreibrecht hat; das prüft der Agent vor dem Merge. Bekommt jemand anderes Schreibrecht, wird erst wieder gemergt, wenn der Inhaber neu entschieden hat. An die Stelle des Pflicht-Checks tritt der CI-Lauf des PRs: Der Sammel-Job `ci-ok` ist vorhanden und auf genau diesem Head grün (`gh pr checks`), und der Merge nennt ihn (`--match-head-commit`). `ci-ok` nennt die erwarteten Jobs des Repos und wird rot, wenn einer fehlt, übersprungen oder nicht grün ist. Einzige Ausnahme: In Repos ohne Code (`cwk.json`: `"code": false`) sind die Code-Jobs keine erwarteten Jobs und dürfen übersprungen sein, wie es `ci-ok` aus dem CWK schon prüft. Bestehende private Repos ohne `ci-ok` rüsten ihn mit dem Git-Hook bis 2027-01-31 nach; bis dahin müssen alle Jobs ihres Workflows grün sein. Fehlt `ci-ok` nach dieser Frist oder in einem neuen Repo, wird nicht gemergt. Vor dem Merge vergleicht der Agent die Workflows, die Jobliste von `ci-ok` und alles, was die Jobs aufrufen (Skripte, Konfigurationen mit Grenzwerten, Testauswahl), mit dem Stand auf `main`. Beim ersten PR eines Repos vergleicht er mit den Prüfungen aus dem Plan. Fehlt im PR ein Job oder ein Prüfschritt, der dort steht, oder wird einer übersprungen oder abgeschwächt (z. B. niedrigerer Grenzwert, weniger geprüfte Dateien), wird nur mit Begründung im PR und dokumentierter Freigabe des Inhabers gemergt. Artikel II bleibt davon unberührt: Eine Prüfung wird nie entfernt oder abgeschwächt, damit die CI grün wird. Falsche Abnahmetests korrigiert nur der Testautor mit Bezug auf das AK (`sdd-ablauf.md`). Der Git-Hook sperrt direkte Pushes auf `main`; in bestehenden privaten Repos darf er bis 2027-01-31 noch fehlen (`governance.md`). Der grüne CI-Lauf auf dem geprüften Head ist auch in dieser Zeit Pflicht.

Ändert sich ein Pflicht-Check, kommt zuerst der Job per PR nach `main`, danach wird die Regel für den Branch-Schutz umgestellt. Umgekehrt kann kein PR mehr mergen.

Ausnahmen:

- Änderungen an `CONSTITUTION.md` und `docs/prozess/` brauchen die Freigabe des Inhabers im Chat (siehe `governance.md`). Danach mergt der Agent.
- PRs, die etwas veröffentlichen oder künftige Veröffentlichungen prägen, werden nie automatisch gemergt; sie mergt nur der Inhaber, Claude auch nicht selbst (`code-review.md`, Merge-Regel).

## Release (`/release`)

1. **Auslöser:** Ein Vorhaben hat SDD-Stufe 4 erreicht, oder der Inhaber will Changes bündeln. Bis Phase S gibt es kein int; Stufe 4 wird dann auf `main` abgenommen, und `/release` entfällt (`sdd-ablauf.md`, „Verify ohne int“).
2. **Freigabe 1 – Release-Kandidat:** Inhaber bestätigt Version und Inhalt (Changelog). Vorher trägt Claude gemergte Dependabot-Updates ohne Eintrag als Sammeleintrag nach (`aenderungsklassen.md`).
3. Tag `vX.Y.Z` auf `main`, Image wird **einmal** gebaut.
4. int einschalten, Image deployen, Migrationen ausführen, E2E-, Härtungs- und Smoke-Tests laufen lassen.
5. **Abnahme auf int** durch den Inhaber (= SDD-Stufe 4).
6. **Freigabe 2 – prod:** Inhaber gibt frei → dasselbe Image nach prod, Smoke-Tests auf prod.
7. int ausschalten, Changelog und Soll/Ist aktualisieren.

Versionen folgen SemVer: MAJOR = inkompatible Änderung für Nutzer, MINOR = neue Funktion, PATCH = Fix.

## Hotfix (`/hotfix`)

Zuerst die Frage: **Ist `main` gerade releasefähig?**

| Antwort  | Weg                                                                                                                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ja**   | Fix normal über `feature/…` nach `main`, dann `/release` als PATCH.                                                                                                                                   |
| **nein** | `hotfix/…` vom aktuellen prod-Tag, Fix, Tag `vX.Y.Z+1`, int → prod wie beim Release. **Danach derselbe Fix sofort nach `main`** (eigener PR), sonst kehrt der Fehler mit dem nächsten Release zurück. |

In beiden Fällen: Klasse **K** (`aenderungsklassen.md`), zuerst ein Test, der den Fehler zeigt, Review-Agent, beide Freigaben. Bei einem akuten Notfall darf die Change-Seite nachgezogen werden.

## Rückweg

- **Code:** vorheriges Release-Image erneut nach prod deployen (Coolify-Rollback), danach Fix nach vorn.
- **Datenbank:** Migrationen, die Daten löschen oder umbauen, sind zerstörerische Aktionen (Artikel V) und brauchen eine eigene Freigabe; vorher wird ein Backup gezogen.

## Für Kundenprojekte

Häufige kleine Releases sind risikoarm, können Nutzer aber überraschen („Mein Knopf ist weg“). Pro Kundenprojekt werden deshalb in der Projekt-Spec festgelegt: Release-Rhythmus, Release Notes für Nutzer, Ankündigung sichtbarer Änderungen und ggf. Feature-Flags.
