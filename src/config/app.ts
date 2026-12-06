/**
 * App-Identität – EINZIGE Stelle für den Namen.
 * Den Namen hier ändern genügt: Titel, Manifest (Startbildschirm), Kopfzeilen
 * und Exportdateien übernehmen ihn automatisch.
 */
export const APP = {
  name: 'myMigi',
  shortName: 'myMigi',
  description: 'Persönliches Migräne- und Gesundheitstagebuch. Alle Daten bleiben auf diesem Gerät.',
  /** Farbe der Statusleiste im Tag-Modus / Migräne-Modus */
  themeColorDay: '#F4E0DD',
  themeColorMigraine: '#2B2027',
  themeColorNight: '#1B1A2E',
} as const;

/**
 * Interner Datenbankname. NIEMALS ändern – auch nicht bei Umbenennung der App,
 * sonst findet die App die bisherigen Daten nicht mehr.
 */
export const DB_NAME = 'mymigi';

/** Kennung im Backup-Dateiformat (ebenfalls unabhängig vom Anzeigenamen). */
export const BACKUP_FORMAT = 'mymigi-backup';
