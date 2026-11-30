# Gym-App: Hinweise für Claude

Persönliche Trainings-App von Gianni (Android-APK + Webversion aus einer Expo-Codebasis,
Daten in Supabase). UI-Sprache: Deutsch, Anrede „du“.

## Produktregeln (nicht verhandelbar)

- **Übungsauswahl und Split automatisiert die App nie.** Sie rechnet nur Gewichte und
  Wiederholungen. Empfehlungen dürfen Lücken benennen („Bizeps seit 11 Wochen ohne Satz“),
  die Entscheidung bleibt beim Nutzer (gern im Gespräch mit Claude).
- Alle Zusatzeingaben sind optional (RIR, Schmerz, Technik, Check-in, Bewertung).
- Gamification bestraft keine Krankheit: Wochen mit ≥ 3 Abwesenheitstagen frieren die Serie ein.
- Die Engine ist deterministisch und getestet; jede Zieländerung hat einen Grundtext.
- Keine persönlichen Daten ins Repo (Repo ist öffentlich). Hevy-Exporte, Importdateien,
  echte Trainingsdaten bleiben außerhalb (`fixtures/private/` ist ignoriert).

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `packages/core` | Engine: Doppelprogression, Wiedereinstieg, Dropsatz, Plausibilität, PRs, Volumen, Serie, Zusammenfassung, Terminvorschlag. Reines TS, Vitest. |
| `packages/data` | Zeilentypen, `Store` (In-Memory + KV-Persistenz, Dirty-Tracking), `SyncEngine` (Push-Upsert, Pull per Cursor, Realtime), `Gym` (alle Aktionen), `derive()` (abgeleitete Sicht), Formatierung. |
| `apps/app` | Expo SDK 58, Expo Router (`src/app`), läuft als Android-App und Web-SPA. |
| `supabase/migrations` | Schema. Angewendet über das Supabase-MCP (Projekt `kbzgvnapifiuzhopttvw`, eu-central-1). |
| `scripts/hevy-import.ts` | Erster Import eines Hevy-Exports (schreibt SQL, `user_id` NULL, Claim beim ersten Login). |
| `scripts/hevy-sync.ts` | Abgleich mit Hevy: neue Übungen, Routinen (Ziele per Engine) und Workouts, idempotent über `external_id`. |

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
- `user_settings.id` = User-ID, damit zwei Geräte nicht zwei Zeilen anlegen.
- RLS: nur eigene Zeilen. `claim_import()` übernimmt die Hevy-Historie beim ersten Login.
  `single_user_guard` erlaubt nur ein bestätigtes Konto, optional mit Allowlist in `private.signup_allowlist`
  (Einträge nur direkt in der DB, nie im Repo).
- `session_exercises.plan` speichert das Ziel des Tages (Wdh.-Bereich, Pause, Ziele, Wiedereinstieg).
  Nach dem Training schreibt `finishSession` neue Ziele in `routine_exercises.targets`.

## Hevy-Abgleich (wenn in Hevy trainiert wurde)

1. Per Hevy-Connector alle Workouts (`get_user_workouts`, alle Seiten) und Routinen (`get_user_routines`) holen,
   als `workouts.json` (Array) und `routines.json` in einen Ordner **außerhalb des Repos** legen.
2. DB-Zustand als `db.json` exportieren (SQL siehe Kopf von `scripts/hevy-sync.ts`: user_id, exercises, routines,
   sessions = vorhandene external_ids, history = Sätze als Tokens).
3. Für unbekannte Übungen `templates.json` aus `search_hevy_exercises` anlegen (Muskeln, Gerät).
4. `npx tsx scripts/hevy-sync.ts <ordner> > sync.sql` (mit `SUMMARY=1` Vorschau auf stderr), dann per Supabase-MCP ausführen.
   Routinen aus dem neuesten Hevy-Ordner werden aktiv, alle anderen archiviert. Ziele: Hevy-Gewicht als Startwert,
   Wiederholungen aus dem letzten e1RM geschätzt; gleiches Gewicht wie zuletzt → Engine (`nextTargets`).

## App-Konventionen

- Kein `Alert.alert` (funktioniert im Web nicht): `Sheet`/`Confirm` aus `components/ui.tsx`.
- Plattformdateien: `*.native.ts` für Android (Polyfills, Haptik), `*.ts` fürs Web.
- Supabase-URL/Key in `src/lib/supabase.ts` (öffentlich by design), per `EXPO_PUBLIC_SUPABASE_URL` überschreibbar (Tests).
- Zurück zu den Tabs mit `goHome(router)`, nie `router.replace('/')` (sonst doppelte Tab-Instanz).

## Build und Auslieferung

- `.github/workflows/android.yml`: Tests, `expo prebuild`, `gradlew assembleRelease` (arm64), Release `android-<run>`
  mit Asset `gym-app.apk`. Neueste APK immer unter `releases/latest/download/gym-app.apk`.
  Signiert mit dem Debug-Keystore des Expo-Templates (gleich bleibend, Updates installieren sich drüber).
- `.github/workflows/web.yml`: Web-Export mit `EXPO_BASE_URL=/gym-app`, Deploy auf GitHub Pages.
- `.github/workflows/android-smoke.yml`: baut dieselbe App für x86_64, startet sie im Emulator und prüft per
  `uiautomator`, dass der Login-Screen erscheint (die Handy-APK ist nur arm64 und läuft im x86-Emulator nicht).
- `e2e/`: Browser-Test der Webversion gegen einen nachgebauten Supabase-Server mit synthetischen Daten.
- GraphQL ist aus Claude-Sessions gesperrt: Releases/Runs per `gh api repos/...` (REST) abfragen.

## Offene Punkte

- `claim_import()` kann nach dem ersten Login gelöscht werden (Supabase-Advisor warnt, ist aber abgesichert).
- Bestätigungslinks von Supabase zeigen auf die Standard-Site-URL; die Allowlist bestätigt die eigene Adresse
  deshalb direkt beim Registrieren.

## Ideen für später

Fortschrittsfotos mit Overlay und Lichtcheck, Kalender-Export und Push-Erinnerungen,
Ernährung (Open Food Facts), Schlaf, Import des Körpergewichts aus dem Hevy-Export.
