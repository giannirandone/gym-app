# Gym-App: Produktkonzept

Bereinigte Fassung des ursprünglichen Konzepts vom 26.–30.11.2026, ohne persönliche Trainingsdaten. Es beschreibt,
wohin die App will. Bei Widersprüchen gelten `CLAUDE.md` (Architektur, Produktregeln, neuere Entscheidungen) und
`docs/anforderungen.md` (Status je Anforderung). Technik-Stack, Datenmodell und Meilensteinplan des ersten Entwurfs
(Next.js, PowerSync, iOS zuerst) sind überholt: umgesetzt ist eine Expo-Codebasis für Android und Web mit eigener
Sync-Engine auf Supabase.

## Zusammenfassung

Ein Trainings-Logger mit eingebauter Analyse-Engine: Nach jeder Einheit gibt es konkrete Ziele und Empfehlungen.
Training, Körpergewicht, Ernährung, Schlaf und Kalender laufen in einem gemeinsamen Datenmodell zusammen. Die App
nutzt man im Gym und im Alltag, die Webversion ist das größere Cockpit für Planung und Analyse.

**Fünf Kernversprechen**

1. **Trainieren ohne Nachdenken:** Jede Einheit startet mit fertigen Zielen pro Satz. Ein Tipp bestätigt einen Satz.
2. **Nach jeder Einheit ist klar, wie es weitergeht:** neue Ziele, höchstens drei Empfehlungen und der nächste Termin.
3. **Alles Zusätzliche ist optional:** RIR, Schmerz, Ausführung und Check-in sind nie Pflicht. Die Analyse kommt mit Lücken klar.
4. **Die App rechnet, du entscheidest:** Gewichte und Wiederholungen passt die Engine an. Übungsauswahl, Split und Ziele bleiben beim Nutzer (gern im Gespräch mit Claude).
5. **Zusammenhänge statt Datenfriedhof:** Schlaf, Ernährung, Gewicht und Leistung werden verknüpft. Jede Aussage nennt ihre Datenbasis. Ursachen klären Experimente, nicht bloße Korrelationen.

**Was die App anders macht als Hevy**

| Bereich | Hevy | Gym-App |
| --- | --- | --- |
| Steigerung | Zeigt die Werte vom letzten Mal | Regeln pro Übung mit Steigerungsstufen, Dropsatz-Auslösern und Wiedereinstieg nach Pausen |
| Geräte | Freitext-Notizen wie „Sitz 3, Lehne 3“ | Geräteeinstellungen, Einheit (kg/lb) und Gewichtsschritte pro Gerät |
| Feedback | RPE pro Satz | RIR, Schmerz und Ausführungsqualität mit einem Tipp, alles optional |
| Kontext | Training und Körpermaße | Zusätzlich Ernährung, Schlaf, Abwesenheiten und Kalender |
| Analyse | Diagramme pro Übung | Engine mit Empfehlungen, Volumen pro Muskel, Anomalien, Korrelationen und Experimenten |
| Datenhoheit | API nur mit Pro | Eigene Datenbank, Export jederzeit, Claude-Zugriff über einen eigenen MCP-Server |

## Leitprinzipien

Sieben Regeln entscheiden Design-Konflikte. Widerspricht ein Feature einer davon, fällt das Feature.

1. **Gym-Modus zuerst.** Ein Satz ist ein Tipp. Große Tippflächen, Bedienung mit einer Hand, offline nutzbar. Jede Zusatzeingabe ist in unter 2 Sekunden erledigt oder übersprungen.
2. **Optional statt Pflicht.** Außer Gewicht und Wiederholungen ist jedes Feld optional. Die App fragt nur, wenn die Antwort eine Entscheidung ändert.
3. **Die App rechnet, du entscheidest.** Die Struktur des Trainings ändert die App nie selbst.
4. **Erklärbar.** Jede Empfehlung zeigt ihr „Warum“ mit den Zahlen und der Regel, die gegriffen hat.
5. **Ruhig.** Nach einer Einheit höchstens drei Empfehlungen, höchstens eine Push-Nachricht pro Tag (selbst gesetzte Erinnerungen ausgenommen). Ehrlichkeit bei Serie und Tagesfarben regelt `CLAUDE.md`.
6. **Eigene Daten.** Lokal zuerst, Sync in die eigene Datenbank, Export jederzeit als JSON oder CSV.
7. **Ehrliche Statistik.** Zusammenhänge immer mit Stichprobengröße und Sicherheit. Von Ursachen spricht die App nur, wenn ein Experiment sie gezeigt hat.

Maßstab für jede Eingabe: Sie muss später eine Empfehlung besser machen, sonst wird sie nicht abgefragt.

## Kontrollgrenzen

„Vorschlag“ heißt: ein Tipp übernimmt ihn, ohne Tipp passiert nichts.

| Bereich | Voreinstellung | Was die App tut | Was nur der Nutzer tut |
| --- | --- | --- | --- |
| Gewicht und Wiederholungen der nächsten Einheit | Automatisch | Schreibt neue Ziele nach den Regeln in die Routine, sichtbar im Abschluss | Regeln festlegen, Ziele ändern |
| Dropsatz | Vorschlag | Bietet im passenden Satz einen Dropsatz mit Gewicht an | Ihn machen oder nicht |
| Wiedereinstieg nach Pause oder Krankheit | Vorschlag | Bietet reduzierte Gewichte und Sätze an | Bestätigen oder normal trainieren |
| Satzzahl pro Übung | Vorschlag | Empfiehlt mehr oder weniger Sätze, etwa bei Volumenlücken | Die Satzzahl ändern |
| Übungsauswahl, Reihenfolge, Split | Nur Nutzer | Zeigt Hinweise wie Stagnation oder Schmerz, ändert nichts | Übungen tauschen, ergänzen, streichen |
| Pläne von Claude | Nur Nutzer | Legt sie als Entwurf mit Vergleich ab | Freigeben, anpassen, verwerfen |
| Kalendertermin | Vorschlag | Schlägt Tag, Uhrzeit und Routine vor | Bestätigen oder anpassen |
| Kalorien- und Makroziele | Vorschlag | Empfiehlt Anpassungen aus Gewichtstrend und Aufnahme | Ziele festlegen |
| Schlaf und Gewicht aus Health-Apps | Automatisch | Importiert im Hintergrund | Quellen freigeben oder entziehen |
| Übungspause | Automatisch | Blendet die Übung bis zum Enddatum aus und fragt danach | Pause anlegen und beenden |

Jede automatische Änderung ist nachvollziehbar (alter und neuer Wert, Auslöser) und lässt sich zurücknehmen.

## Module

Umgesetzt sind vor allem Training, Abschluss, Planung, Körper, Analyse und Import (Stand in `docs/anforderungen.md`).
Die folgenden Beschreibungen sind die Zielbilder, besonders für die offenen Module.

### Plan, Routinen und Geräte

- **Vorgaben pro Übung in der Routine:** Satzzahl, Wiederholungsbereich, Ziel-RIR (optional), Pause, Supersatz-Gruppe, Steigerungs- und Dropsatz-Regel, Notiz.
- **Geräteprofil:** Einheit (kg oder lb), Steigerungsstufe, optional verfügbare Gewichte, Minimum und Maximum, Lastkonvention (pro Hand, gesamt, pro Seite), Einstellungen wie „Sitz: 3“ mit Verlauf. Mehrere Gyms: das Profil hängt am Gym, die Übung bleibt für die Statistik dieselbe.
- **Kurzversion:** als „Kern“ markierte Übungen ergeben eine kürzere Routine mit eigener Zeitschätzung.
- **Planversionen:** jede Änderung als neue Version mit Vergleich.
- **Übungskatalog:** eigene Übungen, Bilder und Anleitungen optional aus free-exercise-db (gemeinfrei, über 800 Übungen).

### Live-Session

- Übungskarte mit Geräteeinstellungen, Notiz fürs nächste Mal, Ziel pro Satz und „Letztes Mal“.
- Häkchen übernimmt das Ziel; Abweichungen per Stepper im Raster des Geräts.
- Pausentimer startet automatisch, vibriert vor dem Ende, läuft auf dem Sperrbildschirm weiter.
- Supersätze springen von A zu B, die Pause beginnt nach B. Dropsatz-Vorschlag, wenn die Regel greift.
- Plausibilitätsprüfung bei großen Abweichungen oder Werten außerhalb des Rasters.
- Reihenfolge ändern, Übung aussetzen oder ergänzen gilt nur für diese Einheit.
- Später: App für die Uhr (eigener Meilenstein, nativer Code).

### Check-in vor dem Training

Ein Screen mit großem Knopf „Alles normal, los“. Vorausgefüllt: Tage seit der letzten Einheit, Schlaf, offene
Abwesenheiten. Optionale Chips: krank gewesen, Schlaf, Energie, Beschwerden. Die Krankheitsfrage erscheint erst ab
8 Tagen ohne Training. Folge: Wiedereinstiegsprotokoll als Vorschlag, „Normal trainieren“ gleichwertig daneben.

### Feedback

RIR nach dem letzten Satz als Chip-Leiste (0, 1, 2, 3, 4+); ohne RIR schätzt die Engine aus dem Wiederholungsabfall.
Übungs-Feedback eingeklappt: Schmerz mit Region, Ausführung, Bewegungsumfang. Aussetzen mit Grund, Notiz fürs
nächste Mal, Bewertung der Einheit. Schmerz stoppt die Steigerung, unsaubere Ausführung hält das Gewicht, RIR ≥ 3 am
oberen Ende erlaubt einen größeren Sprung.

### Abschluss und Empfehlungen

Ein scrollbarer Screen: Zusammenfassung mit Vergleich zum letzten Mal, nächste Ziele pro Übung mit Grund (etwa
„Latzug: 50 kg × 12/12/9 → 50 kg × 12/12/10, Wiederholungen aufbauen“), bis zu drei Empfehlungen nach Wirkung,
nächster Termin, Wochenziel und Abzeichen. Empfehlungen, die den Plan betreffen, sind immer Fragen.

### Planung, Kalender und Erinnerungen

Nächste Routine der Rotation, frühestens nach der Erholung der betroffenen Muskeln, im bevorzugten Zeitfenster, als
Vorschlag mit Alternativen. Bestätigt landet er im Kalender (heute per Link, später automatisch). Lokale
Erinnerungen, nach einem verpassten Termin höchstens eine Nachricht. Plan gegen Ist in Farben (Regeln in `CLAUDE.md`).

### Abwesenheiten und Übungspausen

Abwesenheit mit Zeitraum und Typ (krank, verletzt, Urlaub, Reise, keine Zeit, Sonstiges); danach greift der
Wiedereinstieg. Übungspause mit Grund, Körperregion und Enddatum; danach fragt die App, ob es wieder geht (Start mit
80 %). Beschwerden-Verlauf aus Feedback, Aussetzen und Check-in als Zeitleiste im Web.

### Körpergewicht, Maße und Fotos

Trendgewicht statt Tageswert, wöchentliche Veränderung in kg und Prozent. Taillenumfang mit Messanleitung (morgens,
Höhe Bauchnabel, nach dem Ausatmen). Gewicht und Taille zusammen gelesen, als Hinweis, nicht als Diagnose.
Fortschrittsfotos mit festen Posen, halbtransparentem Overlay des letzten Fotos, Lichtcheck gegen ein Referenzfoto,
Vergleich zweier Tage per Schieberegler; lokal und verschlüsselt gespeichert, Cloud nur auf Wunsch. Relativkraft
(Kraft durch Körpergewicht).

### Ernährung

Barcode scannen (EAN und QR), suchen, Zuletzt und Favoriten, eigene Lebensmittel, Rezepte mit Grammzutaten.
Datenquellen: Open Food Facts für Markenprodukte, Bundeslebensmittelschlüssel 4.0 für generische Lebensmittel, lokal
zwischengespeichert. Tagesansicht gegen Ziele (Trainings- und Ruhetag). Energiebilanz nach dem Prinzip von
MacroFactor, daraus wöchentlich ein Vorschlag für die Kalorienziele. Eintragen auch per Claude über den MCP-Server.
Import aus anderen Apps über deren Datenexport.

### Schlaf

Ohne Wearable über Schlaf-Apps, die in Health Connect (Android) bzw. Apple Health schreiben. Daten: Einschlafen,
Aufwachen, Dauer, Phasen falls vorhanden. Selbsteinschätzung 1–5 mit einem Tipp. Kennzahlen: Dauer, Regelmäßigkeit
(Schwankung der Schlafmitte), Defizit der letzten 7 Tage. Fließt in Check-in, Korrelationen und Terminvorschläge.

### Insights

Fortschritt pro Übung (e1RM, Wiederholungsrekorde, Zielerreichung), Volumen pro Muskel und Woche (Regeln in
`CLAUDE.md`), Anomalien (Leistungseinbruch, Gewichtssprung, Schlafeinbruch, Tippfehler), Korrelationen mit Versatz
und Experimente für echte Ursachen. Beispiel für eine Aussage: „Nach Nächten unter 6,5 h schaffst du im Schnitt 1,8
Wiederholungen weniger (14 Einheiten, mäßig sicher).“ Rückblick pro Woche und Monat mit den drei wichtigsten Punkten.

### Gamification

Wochenziel-Serie (ehrlich, siehe `CLAUDE.md`), Konsistenz-Kalender, Muskel-Level aus harten Sätzen (vernachlässigte
Muskeln verblassen), Rekorde und Meilensteine, höchstens zwei Wochenaufgaben. Bewusst weggelassen: Ranglisten und
soziale Funktionen. Komplett abschaltbar.

### Claude-Anbindung

Eigener Remote-MCP-Server als Custom Connector (HTTPS, Port 443, Anmeldung per OAuth oder festem Header). Lese-Tools
für Einheiten, Übungsverlauf, Plan, Körper, Ernährung, Schlaf, Abwesenheiten, Insights. Schreib-Tools mit Grenzen:
`log_meal` und `log_body_weight` schreiben direkt, `propose_plan_change` legt nur einen Entwurf zur Freigabe an.
Protokoll aller Anfragen, Widerruf jederzeit, Begrenzung pro Minute.

### Import, Export und Datenhoheit

Import aus einem Hevy-Export bzw. per Hevy-API (Übungen über die Template-ID, lb-Werte als lb). Export vollständig
als JSON und CSV, auf Wunsch wöchentlich automatisch. Ausreißer im Web per Tabelle korrigieren, mit Rückgängig.

### Web-Cockpit

Planer (Woche und Monat, Drag & Drop, Plan gegen Ist), Plan-Editor als Tabelle mit Versionen und Claude-Entwürfen,
Analyse-Baukasten mit eigenen Diagrammen, Übungsdetail, Korrelationsansicht mit Versatz-Regler, Daten-Editor mit
Massenbearbeitung, Ernährungspflege, Regel-Übersicht mit Neuberechnung, druckbare Rückblicke, Verbindungen.
Befehlspalette (`Cmd+K`) und Tastenkürzel. Vorbilder: TrainingPeaks (Planerfüllung in Farben), Intervals.icu (eigene
Felder und API), MacroFactor (Verbrauch aus Aufnahme und Trend), RP Hypertrophy (Satzzahl aus Feedback), Linear
(Tastatur), GitHub (Kästchenkalender, Diff mit Freigabe), Notion (gespeicherte Ansichten).

## Analyse-Engine

Rein, deterministisch, ohne Netzwerk und ohne KI; gleiche Daten ergeben überall dasselbe Ergebnis. Jede Ausgabe trägt
Regel und die Zahlen, auf denen sie beruht. Steigerung (Doppelprogression), Dropsatz und Wiedereinstieg sind
umgesetzt, die Regeln stehen in `CLAUDE.md` und im Code (`packages/core`).

### Formeln

Geschätztes 1RM nach Epley mit RIR als Reserve (ohne RIR gilt RIR = 0, nur Sätze bis 15 Wiederholungen):

```latex
\text{e1RM} = w \cdot \left(1 + \frac{r + \text{RIR}}{30}\right)
```

Trendgewicht als exponentiell geglätteter Mittelwert (Startwert α = 0,1):

```latex
T_t = T_{t-1} + \alpha \, (W_t - T_{t-1})
```

Verbrauch über 21 Tage aus Aufnahme und Trendänderung (7.700 kcal pro kg ist eine Vereinfachung); gerechnet wird nur,
wenn mindestens 80 % der Tage erfasst sind, sonst „Daten zu lückenhaft“:

```latex
\text{TDEE} \approx \overline{E}_{\text{in}} - 7700 \cdot \frac{T_{\text{Ende}} - T_{\text{Start}}}{\Delta t}
```

Anomalie robust mit Median und mittlerer absoluter Abweichung der letzten 28 Werte, auffällig ab |z| ≥ 3,5:

```latex
z = \frac{x - \tilde{x}_{28}}{1{,}4826 \cdot \text{MAD}_{28}}
```

### Statistik für Zusammenhänge

- **Leistungsmaß:** geschaffte durch Zielwiederholungen beim gleichen Gewicht, dazu die Abweichung des e1RM vom 4-Wochen-Trend.
- **Verfahren:** Spearman-Rangkorrelation mit Versatz 0, 1 und 2 Tage, mindestens 12 Paare; viele Tests gleichzeitig mit Benjamini-Hochberg auf 10 % falsche Funde begrenzt.
- **Anzeige:** erst ab |r| ≥ 0,3, Effekt in eigenen Einheiten, mit Anzahl und Sicherheitswort (schwach, mäßig, deutlich).
- **Ursachen:** nur aus Experimenten mit wechselnden Phasen von je mindestens 2 Wochen, Auswertung per Permutationstest; „wahrscheinlich ursächlich“ nur, wenn der Unsicherheitsbereich die Null ausschließt.

### Erklärbarkeit und Versionen

Jede Ausgabe speichert Regel, Version, Eingabewerte, Text und Sicherheit. Ändert sich eine Regel, bekommt sie eine
neue Version; alte Ergebnisse behalten ihre, im Web lassen sich beide vergleichen.

### Tests

Golden Tests mit synthetischen Verläufen, Eigenschaftstests (Gewicht immer im Raster, Übungsauswahl nie geändert,
gleiche Eingabe gleiche Ausgabe, fehlende optionale Angaben nie ein Fehler).

## Designsystem

Ruhig, dunkel zuerst, große Zahlen: im Gym liest man aus einem Meter Entfernung. Ziffern gleicher Breite; Gewicht und
Wiederholungen in der Session groß. Tippflächen mindestens 48 × 48 pt, Hauptaktionen im Daumenbereich. Farbe sparsam,
Bedeutung tragen immer auch Symbol und Text. Haptik statt Animation, wo es geht. Sprache Deutsch mit „du“, kurz,
sachlich, nie vorwurfsvoll. Dynamische Schriftgröße, Kontrast nach WCAG AA, Screenreader. Fehlende Daten: statt leerer
Diagramme steht dort, wie viel noch fehlt. Die Farbsprache für Volumen und Trainingstage regelt `CLAUDE.md`.

## Integrationen

Jede Integration ist optional und einzeln abschaltbar.

| Integration | Zweck | Anbindung | Grenzen und Hinweise |
| --- | --- | --- | --- |
| Open Food Facts | Markenprodukte per Barcode | `GET /api/v3/product/{barcode}`, eigener User-Agent `AppName/Version (E-Mail)` | 15 Produktabfragen und 10 Suchen pro Minute; Suche nicht für Live-Vorschläge beim Tippen. Daten unter ODbL, Bilder unter CC BY-SA, Quelle nennen. Gegen den Staging-Server testen |
| Bundeslebensmittelschlüssel 4.0 | Generische Lebensmittel und Gerichte | Einmal in die Datenbank importieren, häufige Einträge aufs Gerät | Seit Dezember 2025 kostenlos, 7.140 Einträge mit bis zu 138 Nährwerten; Lizenz beim Download prüfen |
| Android Health Connect | Schlaf und Körpergewicht lesen | react-native-health-connect mit Expo-Plugin (Dev-Build) | Ab Android 8, Berechtigungen pro Datentyp |
| Apple HealthKit | Dasselbe auf dem iPhone | @kingstinct/react-native-healthkit | Nur auf dem Gerät, keine Web-API; erst relevant mit iPhone |
| Google Calendar | Nächste Einheit als Termin | OAuth; Termin anlegen, verschieben, löschen; Belegung lesen | Termin-ID speichern, damit Verschieben in beide Richtungen klappt |
| Notion | Termine sehen, optional Log in einer Datenbank | Notion Calendar zeigt Google-Termine; Datenbank über die Notion-API | Keine eingebaute Synchronisierung zwischen Datenbank und Google Calendar |
| Push-Nachrichten | Erinnerungen, Wochenrückblick | expo-notifications lokal, Expo Push für Server-Ereignisse | Höchstens eine Nachricht pro Tag, außer selbst gesetzte Erinnerungen |
| Hevy | Historie und Übergangsphase | Export bzw. API; optional Webhook | Webhook kommt bei jedem neuen Workout, der Endpunkt muss in 5 s mit 200 antworten; API braucht Hevy Pro |
| Claude (MCP) | Live-Zugriff, Mahlzeiten per Chat, Planentwürfe | Remote-MCP-Server als Custom Connector | Verbindung aus der Anthropic-Cloud, nur Port 443 |
| free-exercise-db | Bilder und Anleitungen für Übungen | JSON-Datensatz einmal importieren | Gemeinfrei; eigenes Foto des Geräts hat Vorrang |

## Datenschutz und Sicherheit

- **Speicherort:** Supabase in der EU, keine Gesundheitsdaten in Analyse- oder Werbe-SDKs.
- **Zugriff:** Row Level Security auf jeder Tabelle; der Service-Schlüssel nur auf dem Server.
- **Zugangsdaten Dritter:** Tokens (Google, Notion, Hevy) verschlüsselt auf dem Server, nie im App-Code.
- **Auf dem Gerät:** Gerätesperre und Datenschutzklassen des Systems; Fortschrittsfotos standardmäßig lokal.
- **MCP-Server:** getrennte Rechte für Lesen und Schreiben, Protokoll, Widerruf, Begrenzung pro Minute.
- **Sicherungen und Löschen:** tägliche Datenbanksicherung; ein Knopf löscht Konto und Daten auf Server und Geräten.
- **Entwicklung:** Geheimnisse nur in `.env` und CI-Secrets. Echte Nutzerdaten nie als Testdaten und nie ins Repo; Entwicklung und Tests nur mit synthetischen Daten.

## Offene Produktfragen

- Name der App.
- Lizenzbedingungen des Bundeslebensmittelschlüssels beim Download prüfen.
- Notion: Trainingslog zusätzlich in einer Notion-Datenbank, ja oder nein?

## Quellen

- [Open Food Facts: API-Dokumentation](https://openfoodfacts.github.io/openfoodfacts-server/api)
- [heise: Bundeslebensmittelschlüssel 4.0 kostenlos](https://heise.de/-11123877)
- [Sleep Cycle: Unterstützung für Apple Health](https://support.sleepcycle.com/hc/en-us/articles/207388435-Does-Sleep-Cycle-support-the-Apple-Health-app)
- [TrainingPeaks: Farben für Planerfüllung](https://help.trainingpeaks.com/hc/en-us/articles/204861204)
- [MacroFactor: Berechnung des Verbrauchs](https://help.macrofactorapp.com/dashboard/expenditure)
- [Intervals.icu: Custom JavaScript, API und Webhooks](https://www.intervals.icu/features/custom-javascript/)
- [2sync: Notion und Google Calendar synchronisieren](https://2sync.com/blog/how-to-sync-notion-with-google-calendar)
- [Claude: Custom Connectors mit Remote-MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
- [hevy-mcp: Webhook-Abonnement der Hevy-API](https://glama.ai/mcp/servers/@chrisdoc/hevy-mcp/blob/8730cd073cc6cb274aee1ce755d05cf0882e09e1/src/tools/webhooks.ts)
- [Expo: Kamera und Barcode-Scan](https://docs.expo.dev/versions/latest/sdk/camera/)
- [react-native-health-connect: Wiki](https://github.com/matinzd/react-native-health-connect/wiki)
- [react-native-healthkit](https://github.com/kingstinct/react-native-healthkit)
- [free-exercise-db](https://github.com/yuhonas/free-exercise-db)
