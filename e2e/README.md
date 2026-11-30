# E2E-Check der Webversion

Prüft Login, Claim, Training mit Sätzen, Abschluss, Sync und alle Tabs gegen einen
nachgebauten Supabase-Server (`fake.cjs`, Daten aus `seed.json`, rein synthetisch).

```bash
cd apps/app
EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321 EXPO_PUBLIC_SUPABASE_KEY=test \
  npx expo export -p web --output-dir dist-e2e
cd ../../e2e && npm install
DIST=$PWD/../apps/app/dist-e2e node fake.cjs &   # API :54321, Webseite :8081
node run.cjs                                      # Screenshots in e2e/shots
```

`CHROME=/pfad/zu/chrome` setzen, falls Chrome woanders liegt.
