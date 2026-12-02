# E2E-Check der Webversion

Prüft Login, Einführung, Training mit Sätzen, Zeiten, Kürzer trainieren, Abschluss, Sync, alle Tabs,
Einstellungen, Ziele, Import, Erfolge sowie helles Design auf Englisch und die Desktop-Ansicht der Analyse
gegen einen nachgebauten Supabase-Server (`fake.cjs`, Daten aus `seed.json` plus synthetischer Verlauf über
26 Wochen, eine zweite Routine mit gemeinsamen Übungen, Gewicht, Schulter- und Taillenmaße). Seit 1.2 auch:
Hover in der Heatmap, Oktagon-Regler, Trainingstage mit Stern, Vergrößern, V-Taper und dass eine Session die
Ziele derselben Übung in der anderen Routine nachzieht.

```bash
cd apps/app
EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321 EXPO_PUBLIC_SUPABASE_KEY=test \
  npx expo export -p web --output-dir dist-e2e
cd ../../e2e && npm install
DIST=$PWD/../apps/app/dist-e2e node fake.cjs &   # API :54321, Webseite :8081
node run.cjs                                      # Screenshots in e2e/shots
```

`CHROME=/pfad/zu/chrome` setzen, falls Chrome woanders liegt.
