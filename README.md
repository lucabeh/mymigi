# myMigi

Persönliches Migräne- und Gesundheitstagebuch als installierbare Web-App (PWA).
Offline-fähig, kein Konto, **alle Daten bleiben ausschließlich auf dem Gerät** (IndexedDB).

> Dieses Repository ist öffentlich. Es enthält nur Programmcode – niemals persönliche Daten oder Sicherungsdateien committen.

## Stand
Phase 1 (Fundament): PWA mit Update-Hinweis, versionierte Datenbank mit automatischen Schnappschüssen vor Migrationen,
Designsystem (Tag- und Migräne-Modus), Navigation, Backup (JSON/CSV), Import, Wiederherstellung, Löschen mit doppelter Bestätigung.

## Entwicklung
```bash
npm install
npm run dev          # lokaler Server
npm test             # Unit-Tests (Vitest)
npm run build && npm run e2e   # Klicktests im Android-Format (Playwright)
```

- App-Name ändern: nur `src/config/app.ts` (`APP.name`). Der interne Datenbankname `DB_NAME` bleibt unverändert.
- App-Icon ändern: `design/icon-source.png` ersetzen und `npm run icons` ausführen (Python mit Pillow).
- Schema ändern: neue Version in `src/db/schema.ts` anhängen; vor der Migration wird automatisch ein Schnappschuss angelegt.
- Jeder Push auf `main` wird geprüft und nach GitHub Pages veröffentlicht (`.github/workflows/deploy.yml`).
