# Skripte: Hevy-Import und -Abgleich

Werkzeuge, um ein Hevy-Konto in ein Konto der App zu übernehmen. Sie verarbeiten echte Trainingsdaten und laufen
deshalb **nicht in Entwicklungs-Sessions**: Exporte und erzeugtes SQL liegen immer außerhalb des Repos, entwickelt
und getestet wird nur mit synthetischen Daten. Ziel ist ein Import direkt in der App (PLT-03 in
`docs/anforderungen.md`).

| Datei | Zweck |
| --- | --- |
| `hevy-import.ts` | Erster Import eines kompletten Hevy-Exports (Altbestand: schrieb `user_id` NULL für den inzwischen entfernten Claim; für neue Konten `user_id` direkt setzen). |
| `hevy-sync.ts` | Abgleich: neue Übungen, Routinen (Ziele per Engine) und Workouts, idempotent über `external_id`; zieht die Ziele aller aktiven Routinen nach. |
| `hevy-db.sql` | Exportiert den DB-Zustand eines Kontos als JSON (E-Mail im Platzhalter `name@example.com` einsetzen). |

## Ablauf

1. Alle Workouts (alle Seiten) und Routinen aus Hevy holen und als `workouts.json` (Array) und `routines.json` in
   einen Ordner außerhalb des Repos legen.
2. DB-Zustand mit `hevy-db.sql` exportieren, die Spalte `db` als `db.json` in denselben Ordner.
3. Für unbekannte Übungen `templates.json` mit Muskeln und Gerät aus der Hevy-Übungssuche anlegen.
4. `npx tsx scripts/hevy-sync.ts <ordner> > sync.sql` (mit `SUMMARY=1` Vorschau auf stderr), dann das SQL in der
   Datenbank ausführen.

## Regeln im Skript

- Routinen aus dem neuesten Hevy-Ordner werden aktiv, alle anderen archiviert.
- Ziele neuer Routinen: Hevy-Gewicht als Startwert, Wiederholungen aus dem letzten e1RM geschätzt; gleiches Gewicht
  wie zuletzt → Engine (`nextTargets`), `targets_updated_at` = Bearbeitungsdatum der Hevy-Routine.
- Neue Workouts bestehender Routinen ziehen deren Ziele per Engine nach, wie `finishSession` in der App (außer die
  Ziele sind jünger als das Workout).
- Einheiten: Hevy speichert kg (Faktor 2,20462); `detectEnteredUnit` erkennt getippte lb (auch 72,5 oder 36,8).
  Übungen ohne bisherige Sätze bekommen beim ersten Workout die dort getippte Einheit.
