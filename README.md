# Gym-App

Persönliche Trainings-App: loggt Training wie Hevy, rechnet die Progression selbst
(Doppelprogression, Wiedereinstieg nach Pausen, Dropsätze, Plausibilitätscheck) und
gibt nach jeder Einheit Empfehlungen. Android-App und Webversion aus einer Codebasis,
Daten live synchron über Supabase.

- **APK (neueste):** https://github.com/giannirandone/gym-app/releases/latest/download/gym-app.apk
- **Web:** https://giannirandone.github.io/gym-app/

| Teil | Ort |
| --- | --- |
| Engine (reine Logik, getestet) | `packages/core` |
| Daten, Offline-Speicher, Sync | `packages/data` |
| App (Android + Web, Expo) | `apps/app` |
| Datenbankschema | `supabase/migrations` |
| Hevy-Import (einmalig) | `scripts/hevy-import.ts` |

```bash
npm install
npm test            # Engine- und Daten-Tests
npm run web         # Webversion lokal
```

Die APK baut GitHub Actions (`.github/workflows/android.yml`), die Webversion geht bei jedem Push auf GitHub Pages.
Details für die Weiterentwicklung: `CLAUDE.md`.
