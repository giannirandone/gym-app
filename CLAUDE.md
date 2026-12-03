# Gym-App: Hinweise für Claude

Trainings-App von Gianni, offen für andere (jeder mit eigenem Konto, kein Social). Android-APK + Webversion
aus einer Expo-Codebasis, Daten in Supabase. Sprachen Deutsch (Anrede „du“) und Englisch, Design hell/dunkel.

## Produktregeln (nicht verhandelbar)

- **Übungsauswahl und Split automatisiert die App nie.** Sie rechnet nur Gewichte und
  Wiederholungen. Empfehlungen dürfen Lücken benennen („Bizeps seit 11 Wochen ohne Satz“),
  die Entscheidung bleibt beim Nutzer (gern im Gespräch mit Claude).
- Alle Zusatzeingaben sind optional (RIR, Schmerz, Technik, Check-in, Bewertung).
- Die Serie ist ehrlich: Jede Woche unter dem Wochenziel beendet sie, auch bei Krankheit oder Urlaub
  (Entscheidung vom 30.11.2026). Badges belohnen lange Serien; nach Krankheit bietet der Start einen leichteren Einstieg an.
- Sync, Offline und Konto sind selbstverständlich und werden nicht als Feature beworben (Anzeige nur bei Problemen).
- Analyse nur mit belastbarer Grundlage: jede Aussage hat eine Quelle in `packages/core/src/refs.ts`, lieber genau und begrenzt als wolkig.
- Die Engine ist deterministisch und getestet; jede Zieländerung hat einen Grundtext.
- Gleiche Übung, gleiche Werte: Nach einer Session rechnet jede aktive Routine mit dieser Übung von der neuen
  Leistung aus weiter, in ihrem eigenen Wdh.-Bereich (Entscheidung vom 02.12.2026). Varianten mit anderem
  Gewicht (Griff, Fußstellung) sind eigene Übungen.
- Farben sind eine Sprache: Volumen je Muskel rot unter 4 (kaum messbar), gelb 4–9 (wächst), grün 10–18
  (empfohlen, ACSM 2026: ≥ 10 Sätze pro Woche), blau ab 19 harten Sätzen pro Woche; jede Grenze ist ein messbarer
  Wachstumsschritt der Dosis-Wirkungs-Meta-Regression (Pelland et al. 2025: Mindestdosis ≈ 4, dann +6, +8,5 Sätze).
  Bewertet werden nur Schwerpunkt- und Ziel-Muskeln (`ratedMuscles`, dieselbe Liste wie die Hebel), andere sind grau;
  die laufende Woche bleibt offen (nur Rahmen), bis sie grün ist (`volumeShade`; Entscheidungen vom 03.12.2026).
  Trainingstage nutzen dieselbe Palette: blau alles geschafft, grün ab 95 % und
  jede Übung 2 Sätze, gelb weniger (auch ein halbes Training), rot unter einem Drittel, ohne Plan unter 4 Sätzen
  oder Termin verstrichen. Stern = neues Höchstgewicht im Wdh.-Bereich (`days.ts`).
- Bewertungen messen zuerst am eigenen Ziel (V-Taper statt Normwert, Hebel für eigene Ziele vorn);
  Normwerte (Taille zu Größe, FFMI) bleiben als Gesundheits- bzw. Vergleichsrahmen sichtbar.
- Keine persönlichen Daten ins Repo (Repo ist öffentlich). Hevy-Exporte, Importdateien,
  echte Trainingsdaten bleiben außerhalb (`fixtures/private/` ist ignoriert).

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `packages/core` | Engine: Doppelprogression (RIR, Gewichtsstufen), Wiedereinstieg, Dropsatz, Plausibilität, PRs, Volumen, Serie, Zusammenfassung mit Ranking, Terminvorschlag nach Muskel-Erholung (2 Kalendertage je Muskel, ACSM), Analyse (Heatmap nach KW, Trends, Hebel mit Zielbezug), Tagesbewertung und Stern (`days.ts`), Oktagon mit 8 Bereichen (`groups.ts`), Körper (Trend, Navy, FFMI, Taille/Größe, V-Taper), Badges, Ziele (inkl. V-Taper), Zeiten, Quellen (`refs.ts`), Texte de/en (`i18n.ts`). Reines TS, Vitest. |
| `packages/data` | Zeilentypen, `Store` (In-Memory + KV-Persistenz, Dirty-Tracking), `SyncEngine` (Push-Upsert, Pull per Cursor, Realtime), `Gym` (alle Aktionen, Rückgängig-Stapel), `derive()` (abgeleitete Sicht), Messwert-Arten und CSV-Import (`metrics.ts`), Start-Übungsbibliothek (`catalog.ts`), Formatierung de/en. |
| `apps/app` | Expo SDK 58, Expo Router (`src/app`), läuft als Android-App und Web-SPA. |
| `supabase/migrations` | Schema. Angewendet über das Supabase-MCP (Projekt `kbzgvnapifiuzhopttvw`, eu-central-1). |
| `supabase/functions/signup` | Registrierung: legt bestätigte Konten über die Admin-API an (verify_jwt aus, prüft E-Mail und Passwortlänge). |
| `scripts/hevy-import.ts` | Erster Import eines Hevy-Exports (Altbestand: schrieb `user_id` NULL für den inzwischen entfernten Claim; für neue Konten `user_id` direkt setzen). |
| `scripts/hevy-sync.ts` | Abgleich mit Hevy: neue Übungen, Routinen (Ziele per Engine) und Workouts, idempotent über `external_id`; zieht Ziele aller aktiven Routinen nach. DB-Zustand vorher mit `scripts/hevy-db.sql`. |

## Befehle

```bash
npm install
npm test                 # core + data (TZ=Europe/Berlin)
npm run typecheck        # alle Workspaces
npm run web              # Webversion lokal (Expo)
cd apps/app && npx expo export -p web      # Web-Build
cd apps/app && npx expo export -p android  # JS-Bundle-Check für Android
```

## Daten und Sync

- Jede Tabelle: `id uuid`, `user_id`, `created_at`, `updated_at` (Trigger setzt `now()`), `deleted_at`.
  Löschen ist immer Soft-Delete, damit es synchronisiert.
- Clients schreiben **immer ganze Zeilen** (Upsert auf `id`, Eltern vor Kindern, Reihenfolge in `TABLES`).
- Pull: pro Tabelle `updated_at > cursor − 60 s`, sortiert nach `updated_at, id`, paginiert per Offset
  (Import und Claim erzeugen viele Zeilen mit gleichem Zeitstempel).
- Lokale, noch nicht gesendete Zeilen gewinnen gegen Server-Zeilen, bis sie gepusht sind.
- `user_settings.id` = User-ID, damit zwei Geräte nicht zwei Zeilen anlegen. `prefs` (jsonb) hält Phase,
  Schwerpunkte, Terminzeiten, Erinnerung, Pausentimer, Profil, Onboarding. Design und Sprache liegen zusätzlich
  gerätelokal (`gymlocal:prefs`) und werden beim Start gelesen; Wechsel = App-Neustart (`reloadAppAsync`).
- `metrics`: alle Messwerte (Gewicht, Umfänge, Schlaf, …) als `kind` + `value`; neue Arten nur in `metrics.ts`.
  `body_measurements` ist Altbestand (Version 1.0), wird nicht mehr synchronisiert.
- `goals`: eigene Ziele (`lift`, `body`, `habit`, `volume`, `vtaper` = Schulter durch Taille), `achieved_at` beim ersten Erreichen.
- `routine_exercises.targets_updated_at`: wann Ziele zuletzt gesetzt wurden; der Wiedereinstieg zählt ab dem
  späteren Datum von letzter Ausführung und Zielsetzung (keine doppelte Reduktion nach einem Neustart).
- RLS: nur eigene Zeilen. Registrierung offen über die Edge Function `signup` (sofort bestätigt, keine Mail).
  Passwort-Reset braucht eigenen SMTP in Supabase (Standard-SMTP liefert nur an Team-Adressen).
- `session_exercises.plan` speichert das Ziel des Tages (Wdh.-Bereich, Pause, Ziele, Wiedereinstieg).
  Nach dem Training schreibt `finishSession` neue Ziele in `routine_exercises.targets`, für die eigene Routine und
  jede andere aktive Routine mit derselben Übung (Grundtext dann „Aus <Routine>: …“, `next[].routineId`).
- Tagesfarben (`trainingDayInfo`): geplante Sätze aus `plan`; Hevy-Sessions ohne Plan werden an der heutigen
  Routine gemessen. Verstrichene bestätigte Termine ohne Training sind rote Tage.

## Hevy-Abgleich (wenn in Hevy trainiert wurde)

1. Per Hevy-Connector alle Workouts (`get_user_workouts`, alle Seiten) und Routinen (`get_user_routines`) holen,
   als `workouts.json` (Array) und `routines.json` in einen Ordner **außerhalb des Repos** legen.
2. DB-Zustand mit `scripts/hevy-db.sql` exportieren (E-Mail bzw. User-ID einsetzen, Spalte `db` als `db.json`).
   Große Ergebnisse legt das MCP als Datei ab: JSON aus dem `untrusted-data`-Block ziehen.
3. Für unbekannte Übungen `templates.json` aus `search_hevy_exercises` anlegen (Muskeln, Gerät).
4. `npx tsx scripts/hevy-sync.ts <ordner> > sync.sql` (mit `SUMMARY=1` Vorschau auf stderr), dann per Supabase-MCP ausführen.
   Routinen aus dem neuesten Hevy-Ordner werden aktiv, alle anderen archiviert. Ziele neuer Routinen: Hevy-Gewicht als
   Startwert, Wiederholungen aus dem letzten e1RM geschätzt; gleiches Gewicht wie zuletzt → Engine (`nextTargets`),
   `targets_updated_at` = Bearbeitungsdatum der Hevy-Routine. Neue Workouts bestehender Routinen ziehen deren Ziele per
   Engine nach, wie `finishSession` in der App (außer die Ziele sind jünger als das Workout).
   Einheiten: Hevy speichert kg (Faktor 2,20462); `detectEnteredUnit` erkennt getippte lb (auch 72,5 oder 36,8).
   Übungen ohne bisherige Sätze bekommen beim ersten Workout die dort getippte Einheit.

## App-Konventionen

- Kein `Alert.alert` (funktioniert im Web nicht): `Sheet`/`Confirm` aus `components/ui.tsx`.
- Texte nur über `t()` aus `lib/i18n.ts` (i18next), Wörterbücher `src/locales/de.ts` und `en.ts` (gleiche Schlüssel,
  Plural über `_one`/`_other`). Engine-Texte über `tr()` in `packages/core/src/i18n.ts`.
- Farben nur aus `C` (`lib/theme.ts`, Palette dunkel/hell wird beim Start gewählt).
- Rückgängig: Aktionen mit `undoLabel` merken sich die alten Zeilen; `toast(text, { label: t('ui.undo'), onPress: gym.undo })`.
- Plattformdateien: `*.native.ts` für Android (Polyfills, Haptik), `*.ts` fürs Web.
- Supabase-URL/Key in `src/lib/supabase.ts` (öffentlich by design), per `EXPO_PUBLIC_SUPABASE_URL` überschreibbar (Tests).
- Zurück zu den Tabs mit `goHome(router)`, nie `router.replace('/')` (sonst doppelte Tab-Instanz).
- Schaubilder (`components/charts.tsx`): Details über eine Zeile oberhalb (`DetailLine`), im Web per Hover, in der
  App per Tippen; Vergrößern über `ZoomButton` + `ZoomModal` (Web: Panel, App: Vollbild mit mehr Verlauf).

## Build und Auslieferung

- `.github/workflows/android.yml`: Tests, `expo prebuild`, `gradlew assembleRelease` (arm64), Release `android-<run>`
  mit Asset `gym-app.apk`. Neueste APK immer unter `releases/latest/download/gym-app.apk`.
  Signiert mit dem Debug-Keystore des Expo-Templates (gleich bleibend, Updates installieren sich drüber).
- `.github/workflows/web.yml`: Web-Export mit `EXPO_BASE_URL=/gym-app`, Deploy auf GitHub Pages.
- `.github/workflows/android-smoke.yml`: baut dieselbe App für x86_64, startet sie im Emulator und prüft per
  `uiautomator`, dass der Login-Screen erscheint (die Handy-APK ist nur arm64 und läuft im x86-Emulator nicht).
- `e2e/`: Browser-Test der Webversion gegen einen nachgebauten Supabase-Server mit synthetischen Daten.
- GraphQL ist aus Claude-Sessions gesperrt: Releases/Runs per `gh api repos/...` (REST) abfragen.

## Arbeitsweise (mit Gianni vereinbart)

- Hevy-Daten nur bei größeren Analysen aktualisieren, nicht für das Laden der letzten Session (spart Credits).
- Nach jeder Runde ein Doc: Anforderungen, Kontext, gezielte Fragen, Tabellen mit leerer Kommentar-/Antwortspalte.
- Seine Anmerkungen in Docs sind verbindliches Feedback.

## Offene Punkte

- Passwort-Reset: eigener SMTP und Site-URL im Supabase-Dashboard nötig (Entscheidung bei Gianni).
- Google-Kalender-Abgleich (automatisch eintragen/absagen) braucht ein Google-Cloud-Projekt; bisher Link-Vorlage.
- Gespeicherte Zusammenfassungen behalten die Sprache von damals.

## Ideen für später

Ernährung (Open Food Facts), Fortschrittsfotos mit Overlay und Vergleich, automatischer Kalender-Abgleich,
Schlaf über Health Connect, Web als Planungszentrale (Desktop-Layout über die Analyse hinaus).
