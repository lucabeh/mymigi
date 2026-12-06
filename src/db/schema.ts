import type { Transaction } from 'dexie';
import { adjustMedicationsV3, regroupCatalogsV5, seedCatalogs, seedTrackingCatalogs } from './seed';

/**
 * Versioniertes Datenbankschema.
 *
 * Regeln für spätere Phasen:
 *  - Bestehende Versionen NIE verändern, immer eine neue Version anhängen.
 *  - Vor jeder Migration legt `applySchema` automatisch einen Schnappschuss
 *    aller Daten in der Tabelle `snapshots` an (siehe db.ts).
 *  - Datumsangaben als Text: Tag = 'YYYY-MM-DD' (logischer Tag), Zeitpunkt = ISO-String.
 *
 * Ereignisbasiertes Modell: jede Tabelle enthält einzelne Einträge mit Datum
 * (und optionaler Zeit), nicht ein Objekt pro Tag.
 */
export interface SchemaVersion {
  version: number;
  stores: Record<string, string | null>;
  /** Optionale Datenumwandlung, läuft NACH dem automatischen Schnappschuss. */
  upgrade?: (tx: Transaction) => PromiseLike<unknown> | void;
}

/** Tabellen mit Nutzerdaten (Tagebuch-Einträge). */
export const ENTRY_TABLES = [
  'episodes', // Migräne-/Kopfschmerz-Episoden (startDate/endDate, Tagesabschnitt)
  'painEntries', // Schmerzstärke 0–10 zu einem Zeitpunkt (ab Version 2)
  'symptomEntries', // Symptome, auch ohne Kopfschmerz
  'medIntakes', // Medikamenten-Einnahmen inkl. Wirkung
  'reliefEntries', // Selbsthilfe-Maßnahmen
  'sleep', // Schlaf (echte Zeitpunkte)
  'checkins', // Befinden, Energie, Stress
  'periods', // Periode
  'drinks',
  'meals',
  'activities',
  'relaxation',
  'supplementLog',
  'screenTime',
  'visionAids', // Sehhilfen pro Tag
  'appointments', // z. B. Prophylaxe, Rezept
  'weather',
] as const;

/** Frei bearbeitbare Kataloge. */
export const CATALOG_TABLES = [
  'medications',
  'supplements',
  'symptoms',
  'reliefMeasures',
  'drinkSizes',
] as const;

/** Alles, was zu einem Backup gehört (Schnappschüsse selbst ausgenommen). */
export const DATA_TABLES = [...ENTRY_TABLES, ...CATALOG_TABLES, 'settings'] as const;
export type DataTableName = (typeof DATA_TABLES)[number];

export const SCHEMA_VERSIONS: SchemaVersion[] = [
  {
    version: 1,
    stores: {
      settings: 'key',
      snapshots: 'id, createdAt',

      episodes: 'id, startDate, endDate',
      symptomEntries: 'id, date, episodeId',
      medIntakes: 'id, date, episodeId, medicationId',
      reliefEntries: 'id, date, episodeId',
      sleep: 'id, date',
      checkins: 'id, date',
      periods: 'id, startDate',
      drinks: 'id, date',
      meals: 'id, date',
      activities: 'id, date',
      relaxation: 'id, date',
      supplementLog: 'id, date, supplementId',
      screenTime: 'id, date',
      visionAids: 'id, date',
      appointments: 'id, date, kind',
      weather: 'id, date',

      medications: 'id, sortOrder',
      supplements: 'id, sortOrder',
      symptoms: 'id, sortOrder',
      reliefMeasures: 'id, sortOrder',
      drinkSizes: 'id, sortOrder',
    },
  },
  {
    // Phase 2a: Schmerz-Einträge; Medikamentenliste vorbelegen, falls leer.
    version: 2,
    stores: { painEntries: 'id, date, episodeId' },
    upgrade: (tx) => seedCatalogs(tx),
  },
  {
    // Medikamentenliste: Naproxen, Ibuprofen, Eletriptan
    version: 3,
    stores: {},
    upgrade: (tx) => adjustMedicationsV3(tx),
  },
  {
    // Phase 2b: Symptome und Selbsthilfe vorbelegen; Indizes für Check-ins/Einträge
    version: 4,
    stores: {
      symptomEntries: 'id, date, episodeId, symptomId',
      reliefEntries: 'id, date, episodeId, measureId',
    },
    upgrade: (tx) => seedTrackingCatalogs(tx),
  },
  {
    // Gruppen/Farben für Symptome und Selbsthilfe; Selbsthilfe-Liste angepasst
    version: 5,
    stores: {},
    upgrade: (tx) => regroupCatalogsV5(tx),
  },
];

export const CURRENT_SCHEMA_VERSION = SCHEMA_VERSIONS[SCHEMA_VERSIONS.length - 1].version;
