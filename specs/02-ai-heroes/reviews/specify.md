## Review: feature/ai-heroes-spec (5c10142) · Vorhaben 02-ai-heroes · Tasks – (Stufe 1 Specify, noch keine Tasks)

Ergebnis: ✅ mergebar (keine 🔴; drei 🟡 sollten vor der Spec-Freigabe ⛔ behoben werden)

Geprüft: `git diff origin/main...HEAD` umfasst nur `specs/02-ai-heroes/spec.md` und `specs/02-ai-heroes/zeiten.md`. Beide Dateien habe ich vollständig gelesen und mit `specs/_vorlagen/`, `specs/01-quiz/spec.md`, `docs/prozess/sdd-ablauf.md`, `code-review.md` und `governance.md` („Öffentlich vs. intern“) abgeglichen. `prettier --check specs/02-ai-heroes/` ist grün. Code, Tests, Lint und Typecheck ändern sich nicht, deshalb habe ich sie nicht ausgeführt. Die CI hat keinen eigenen Spec-Check.

### Befunde

| # | Grad | Datei:Zeile | Befund | Fehlerfall | Artikel |
|---|---|---|---|---|---|
| 1 | 🟡 | `specs/02-ai-heroes/spec.md:46`, `:75`, `:120`, `:125` | Die Definition „Gegenprobe“ (Aufgabe zu einer Rolle, die bisher *nicht* vorn liegt) widerspricht AK-4 und R6. Beide verlangen *jeder* Rolle mindestens eine Gegenprobe. | Bei einem Referenzprofil liegt Rolle B ab der ersten Kompetenzantwort vorn. B kann nach Definition nie eine Gegenprobe bekommen, also wird die Endbedingung aus R6 nie erfüllt. Jeder klare Durchgang läuft dann bis _max_, und AK-9 („klare Profile enden früher“) ist nicht erfüllbar. Lösungsvorschlag: Gegenprobe nur für Rollen verlangen, die nicht vorn liegen, oder für führende Rollen eine eigene Prüfung definieren. | II, IV |
| 2 | 🟡 | `spec.md:144` (AK-18), `:174` (AK-33) | Die Trennung von Kontaktanfrage und Durchgang verbietet nur einen *Verweis*, aber keine genauen Zeitstempel. Die Kontaktanfrage entsteht direkt nach dem Reveal (AK-17). | Gruppe mit 10 Durchgängen. Ein Durchgang endet um 14:31, eine Kontaktanfrage mit Name kommt um 14:32. Das Beratungsteam kann Name und Antworten über die Uhrzeit zusammenführen, obwohl S8 und AK-18 genau das ausschließen sollen. AK-18/AK-33 sollten grobe oder gar keine Zeitangaben festlegen, z. B. nur das Datum. | VIII |
| 3 | 🟡 | `spec.md:117` (AK-1), `:155` (AK-24), `:224` (Frage 5) | Es gibt kein AK gegen Missbrauch des Einladungslinks. Die Wiederholungsregel stützt sich nach dem Vorschlag zu Frage 5 nur auf eine Selbstauskunft. Spec 01 hatte dafür ein Rate-Limit ohne IP-Speicherung (dort AK-20). | Ein weitergegebener Gruppenlink wird 50-mal durchgespielt und jedes Mal mit „zum ersten Mal“ beantwortet. Die Management-Auswertung (AK-21) wird verfälscht, und niemand merkt es. Vorschlag: ein AK zu Begrenzung bzw. Erkennung, mindestens als offene Frage. | VII |
| 4 | ⚪ | `spec.md:72` (R3) | Bei „Kompetenz ≥ _R_“ fehlt die Quelle. R2 nennt ausdrücklich Discovery/Exploration, R3 nicht. AK-6 legt fest, dass Validation nur in R1 und R2 eingeht, das ergibt sich aber erst aus diesem Zusammenhang. | Ein Plan, der für R3 die Validation mitrechnet, erfüllt R3 wörtlich und verletzt AK-6. Vorschlag: „Kompetenz in Discovery/Exploration ≥ _R_“. | IV |
| 5 | ⚪ | `spec.md:143` (AK-17) | Der Beispieltext „Du hast die Aufgaben … gemeistert“ passt nur zu Heroes. Rising Heroes haben ihre Kompetenz nach R3 gerade nicht bestätigt. | Wird der Text wörtlich für Rising Heroes übernommen, steht auf ihrer Seite eine falsche Aussage. | – |
| 6 | ⚪ | `spec.md:145` (AK-19) | Die Folge eines Widerrufs ist offen, wenn Name oder Rolle schon an die Führungskraft gegangen sind. | Eine Person widerruft nach der Weitergabe. Ob das Beratungsteam die Führungskraft informieren muss, ist nicht geregelt und damit nicht testbar. | VIII |
| 7 | ⚪ | `spec.md:154` (AK-23) | Die Rundung hat keine Schrittweite und wird auch in keiner offenen Frage geklärt. Frage 4 betrifft nur Mindestzahl und Zellgrenze. | Ohne festgelegte Schrittweite lässt sich AK-23 nicht testen. Spec 01 hatte dafür 5-Prozent-Schritte. | II |
| 8 | ⚪ | `spec.md:5` (Bezug) | Die Spec verweist auf `docs/ai-heroes.html`, die Datei ist aber nicht eingecheckt. Frage 12 erwähnt das. | Wer das Repo klont, findet die genannte Demo nicht. Bis zur Entscheidung zu Frage 12 als „außerhalb des Repos“ kennzeichnen oder den Verweis entfernen. | XII |

### Checkliste

| # | Prüfpunkt | ✅/❌/– | Anmerkung |
|---|---|---|---|
| 1 | Auftrag | ✅ | Nur Spec und Zeitprotokoll der Stufe 1, keine Technik und kein Code. Die Spec folgt der Vorlage und ergänzt Begriffe, Regelwerk und Abgrenzung sinnvoll. |
| 2 | Korrektheit | ❌ | Inhaltlicher Widerspruch zwischen Gegenprobe, AK-4, R6 und AK-9 (Befund 1), dazu Unschärfe bei R3 (Befund 4). |
| 3 | Tests | ✅ | Jedes AK nennt eine Testart, das Regelwerk ist über Referenzprofile prüfbar. AK-22, AK-24 und AK-34 hängen an blockierenden Fragen, die korrekt markiert sind. |
| 4 | Eingaben | ✅ | AK-32 verlangt Schema-Prüfung und dass kein Script ausgeführt wird. Missbrauch des Links siehe Befund 3. |
| 5 | Sicherheit | ✅ | Keine Secrets. Weder Kundenname noch Ansprechperson noch Konten werden genannt, die Spec weist ausdrücklich darauf hin. Zugriff nur für das Beratungsteam (AK-20, AK-26). |
| 6 | Datenschutz | ❌ | Grundsätzlich gut gelöst (Trennung, Zustimmung, Mindestzahl, Fristen). Lücke durch Zeitstempel (Befund 2). `docs/dsgvo.md` gibt es im Repo noch nicht; das ist mit ⚠️ in Frage 7 offen benannt. |
| 7 | Mensch im Loop | ✅ | Veröffentlichung durch das Beratungsteam (AK-27, AK-28), Auswertung erst nach Freigabe (AK-25). |
| 8 | Zerstörerisches | ✅ | Gruppen endgültig löschen nur nach Bestätigung mit Anzeige des Betroffenen (AK-31). Automatisches Löschen nach Frist wird protokolliert (AK-34). |
| 9 | Code-Qualität | – | kein Code |
| 10 | Abhängigkeiten | – | keine |
| 11 | Fehler | ✅ | Abgelehnte Links und Eingaben werden sichtbar (AK-1, AK-32), Löschläufe protokolliert. |
| 12 | Doku | ✅ | `zeiten.md` ist ab Stufe 1 angelegt. Die Zeile „Spec“ steht noch auf „offen“ und muss vor dem Gate abgeschlossen werden. Spec 01 bleibt bewusst unverändert. |

### Zusammenfassung für den Inhaber

Der Branch legt nur den fachlichen Entwurf für AI Heroes und ein Zeitprotokoll an, Programmcode ist nicht dabei. Der Entwurf ist sorgfältig aufgebaut: Er trennt Interesse, Erfahrung und Kompetenz, schützt Beschäftigte vor Einzelauswertung und benennt die offenen Fragen ehrlich. Es gibt drei inhaltliche Lücken, die du vor der Freigabe klären solltest:

- **Gegenprobe:** Die Regel für Gegenproben lässt sich für die stärkste Rolle nicht erfüllen. Dadurch würde jedes Spiel bis zur Höchstzahl laufen.
- **Uhrzeit:** Über die Uhrzeit ließen sich Kontaktanfrage und Spielergebnis einer Person verbinden.
- **Einladungslink:** Ein weitergegebener Link könnte die Management-Auswertung verfälschen.

Ausprobieren kannst du noch nichts. Lies vor der Freigabe die Regeln R1–R6 mit einem konkreten Beispielprofil durch und beantworte die blockierenden Fragen 1, 4, 5 und 7.
