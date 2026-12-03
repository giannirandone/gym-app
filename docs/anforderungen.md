# Gym-App: Anforderungskatalog

Stand 03.12.2026 (Version 1.2). Eine Anforderung = eine ID. So lässt sich modular arbeiten („setze ANA-05 um“,
„ändere PLN-02“), ohne jedes Mal alles neu zu erklären. Neue Entscheidungen und Status pflegt Claude hier nach.

Web: https://giannirandone.github.io/gym-app/ · APK: https://github.com/giannirandone/gym-app/releases/latest/download/gym-app.apk

Art: **F** Funktion · **U** Gestaltung/Bedienung · **R** inhaltliche Regel (Schwelle, Formel, Definition)
Status: **✓** umgesetzt (Version) · **◐** teilweise · **○** offen · **?** Entscheidung bei Gianni

## Prinzipien (wie das Produkt funktioniert)

1. Die App rechnet selbstständig und schlägt vor, du entscheidest, und Claude berät nur, wenn du willst.
2. Maßstab jeder Bewertung ist dein eigenes Ziel, wissenschaftliche Werte liefern nur den belastbaren Rahmen.
3. Die App bewertet ehrlich, was passiert ist, und unterscheidet dabei fair zwischen weniger tun und nichts tun.
4. Auf den ersten Blick genügt eine stichhaltige Farbe, jedes Detail liegt nur einen Fingertipp darunter.
5. Ein Wert bedeutet überall dasselbe, und Training, Körper, Schlaf und Ernährung werden als ein zusammenhängendes System gelesen.

Feste Produktregeln (Details in `CLAUDE.md`): Übungsauswahl und Split automatisiert die App nie. Zusatzeingaben
sind optional. Jede Aussage der Analyse hat eine Quelle.

## TRN · Training und Progression

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| TRN-01 | F | Nach jeder Session Gewichte und Wiederholungen der nächsten Session automatisch anpassen (Doppelprogression, RIR, echte Gewichtsstufen, Grundtext je Änderung) | ✓ 1.0/1.1 |
| TRN-02 | F | Gleiche Übung in mehreren Routinen: gleiche Werte; nach Tag A rechnet Tag C mit dem Ergebnis von A weiter (im eigenen Wdh.-Bereich) | ✓ 1.2 |
| TRN-03 | R | Steigerung: alle Sätze am oberen Ende → nächste Stufe; sonst +1 Wdh. im schwächsten Satz; zweimal unter dem Bereich → Stufe zurück | ✓ 1.1 |
| TRN-04 | F | Auch die Satzzahl automatisch anpassen (Volumen-Progression) | ? |
| TRN-05 | R | Varianten mit anderem Gewicht (enger Griff, Füße höher) als eigene Übung führen, damit TRN-02 sie nicht vermischt | ? |
| TRN-06 | U | Logging flüssig statt Formular: Haken übernimmt Ziel, Extras hinter Menüs, Supersätze erkennbar | ✓ 1.1 |
| TRN-07 | F | Pausentimer mit Vibration 5 s vorher, auch bei gesperrtem Handy | ✓ 1.1 |
| TRN-08 | F | Dropsatz-Vorschlag, nicht bei viel Reserve im letzten Satz | ✓ 1.1 |
| TRN-09 | F | Wiedereinstieg nach Pause oder Krankheit (90/80/70 %, RIR +1) | ✓ 1.1 |
| TRN-10 | R | Einheit je Übung so, wie das Gerät sie zeigt (kg oder lb); bei einem Wechsel werden alle Sätze und Ziele umgerechnet | ✓ 1.2 |

## PLN · Planung und Termine

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| PLN-01 | F | Terminvorschlag aus der Erholung der Muskeln: zuletzt trainierte Muskeln gegen die der nächsten Routine | ✓ 1.2 |
| PLN-02 | R | Muskel mit harten Sätzen (Hauptmuskel) ruht 2 Kalendertage, andere Muskeln ab dem nächsten Tag; nie zweimal am selben Tag (ACSM 2011: ≥ 48 h je Muskelgruppe) | ✓ 1.2 |
| PLN-03 | F | Standardzeiten (werktags 19, Wochenende 16 Uhr), antippen zum Ändern | ✓ 1.1 |
| PLN-04 | F | Termin in Google Kalender: per Link | ✓ 1.1 |
| PLN-05 | F | Automatischer Kalender-Abgleich (eintragen, bei Änderung absagen); braucht Google-Cloud-Projekt | ? |
| PLN-06 | F | Rollen: Was plant die App allein, was Claude, was der Nutzer? | ? |
| PLN-07 | R | Trainingsfrequenz: jeder Muskel mindestens 2× pro Woche (ACSM 2026) als benannte Lücke? Wochenziel passend zum Split? | ? |

## ANA · Analyse

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| ANA-01 | U | Volumen je Muskel nach Kalenderwochen (KW), Datum und Wert per Hover (Web) bzw. Tippen (App) | ✓ 1.2 |
| ANA-02 | R | Volumenfarben: rot unter 4 (kaum messbar, unter der Mindestdosis), gelb 4–9 (wächst), grün 10–18 (empfohlen: ACSM 2026, ≥ 10 Sätze pro Woche), blau ab 19 (viel) harten Sätzen pro Woche; Grenzen = messbare Wachstumsschritte nach Pelland et al. 2025; gezählt Hauptmuskel 1, Nebenmuskel 0,5; Legende und Detail nennen die Bedeutung, nicht nur die Zahl | ✓ 1.2 |
| ANA-03 | U | Trainingstage wie GitHub, Farben aus der Volumenpalette (Blau = höchste Stufe) | ✓ 1.2 |
| ANA-04 | R | Tagesfarbe aus dem Plan: blau 100 %, grün ab 95 % und jede Übung 2 Sätze, gelb darunter (auch ein halbes Training), rot unter einem Drittel, ohne Plan unter 4 Arbeitssätzen oder Termin verstrichen | ✓ 1.2 (Rot-Kriterium zu bestätigen) |
| ANA-05 | R | Stern: in mindestens einer Übung mehr Gewicht als je zuvor, bei Wiederholungen im Zielbereich | ✓ 1.2 (zu bestätigen) |
| ANA-06 | U | Jedes Schaubild vergrößerbar; Web als Panel, App als Vollbild mit mehr Verlauf | ✓ 1.2 |
| ANA-07 | F | Oktagon „Verteilung“: 8 Bereiche, Regler durch alle Sessions, Vergleich zwei Wochen vorher, Kennzahlen; Zonen wie ANA-02 | ✓ 1.2 |
| ANA-08 | F | Größte Hebel bezogen auf die eigenen Ziele (Ziele werden an die Hebel übergeben) | ◐ 1.2 (Training ja) |
| ANA-09 | F | Wechselwirkungen Training, Schlaf, Ernährung in den Hebeln | ○ |
| ANA-10 | F | Vergleich mit belastbarer Metrik (z. B. FFMI-Median nach Schutz 2002) | ◐ 1.1 |
| ANA-11 | F | „Lokal trainiertes Modell“: Vorschlag persönliche Kalibrierung offener Parameter statt Black Box | ? |
| ANA-12 | U | Session-Ranking und Bewertungsverlauf | ✓ 1.1 |
| ANA-13 | R | Bewertet (farbig) werden nur Schwerpunkt- und Ziel-Muskeln, dieselbe Liste wie bei den Hebeln; andere Muskeln grau mit Zahl; Oktagon-Bereiche ohne bewerteten Muskel mit grauem Punkt | ✓ 1.2 |
| ANA-14 | R | Laufende Woche wird erst bewertet, wenn sie grün ist (vorher nur Rahmen, Detail „noch X bis zur Empfehlung“), damit eine halbe Woche nicht wie eine schlechte aussieht | ✓ 1.2 |
| ANA-15 | F | Spalte „Plan“: wo jeder Muskel mit den aktiven Routinen pro Woche landet (gleiche Farben) | ? |

## KRP · Körper

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| KRP-01 | U | Einzelne Messpunkte per Hover/Tippen, Schaubilder vergrößerbar | ✓ 1.2 |
| KRP-02 | F | V-Taper (Schulter durch Taille) als eigene Karte, gemessen am eigenen Ziel; Taille zu Größe bleibt Gesundheitswert | ✓ 1.2 |
| KRP-03 | F | Gleitender Trend, Wochenrate gegen die Phase | ✓ 1.1 |
| KRP-04 | F | Import aus anderen Apps (CSV, z. B. Hevy-Messungen) ohne Claude | ✓ 1.1 |
| KRP-05 | F | Fortschrittsfotos mit Vergleich | ○ |

## ZIL · Ziele

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| ZIL-01 | F | Eigene Ziele: Übung, Körper, V-Taper, Regelmäßigkeit, Volumen | ✓ 1.2 |
| ZIL-02 | F | Weitere ästhetische Ziele, welche? | ? |
| ZIL-03 | R | Ziele steuern Bewertung und Hebel: Ziel-Muskeln (z. B. V-Taper → Schultern, Latissimus) werden wie Schwerpunkte bewertet | ◐ 1.2 |

## ERN · Ernährung und Supplemente

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| ERN-01 | F | Makro-Tracker: Umfang noch zu definieren | ? |
| ERN-02 | F | Scanner für Lebensmittel (Barcode/QR, Open Food Facts) | ○ |
| ERN-03 | F | Supplement-Tracking | ○ |
| ERN-04 | F | Kalorienziel aus Gewichtstrend, Phase und Kraftentwicklung | ? |

## SLF · Schlaf und Erholung

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| SLF-01 | F | Schlaf erfassen (Dauer, Qualität), manuell oder per Import | ✓ 1.1 |
| SLF-02 | F | Schlaf aus anderen Apps oder Health Connect | ○ |

## PLT · Plattform

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| PLT-01 | F | Android-App und Web, offene Registrierung, Daten strikt getrennt | ✓ 1.1 |
| PLT-02 | F | Passwort-Reset (eigener Mailversand) | ? |
| PLT-03 | F | Hevy-Abgleich: heute per Skript (`scripts/README.md`); Ziel ist ein Import direkt in der App mit Hevy-API-Schlüssel, ohne Claude | ◐ |
| PLT-04 | F | Web als Planungszentrale (Desktop-Layout über die Analyse hinaus) | ○ |

## UX · Gestaltung und Navigation

| ID | Art | Anforderung | Status |
| --- | --- | --- | --- |
| UX-01 | U | Wo finde ich was: Navigation, wenn Ernährung und Schlaf dazukommen | ? |
| UX-02 | U | Gestaltung insgesamt („Design: tbd.“) | ? |
| UX-03 | U | Einstellungen weiter hinten, nicht allgegenwärtig | ✓ 1.1 |
| UX-04 | U | Hell/Dunkel, Deutsch/Englisch, Einführung mit Tour | ✓ 1.1 |
