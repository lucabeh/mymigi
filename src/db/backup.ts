import { strToU8, zipSync } from 'fflate';
import { APP, BACKUP_FORMAT } from '../config/app';
import type { AppDB } from './db';
import { collectTables } from './db';
import { CURRENT_SCHEMA_VERSION, DATA_TABLES } from './schema';
import { createSnapshot } from './snapshots';
import type { Snapshot } from './types';
import { defaultMedications } from './seed';
import { DEVICE_ONLY_SETTINGS } from './settings';

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: 1;
  schemaVersion: number;
  appName: string;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

export async function buildBackup(db: AppDB, now = new Date()): Promise<BackupFile> {
  const tables = await db.transaction(
    'r',
    DATA_TABLES.map((n) => db.table(n)),
    () => collectTables((n) => db.table(n), [...DATA_TABLES]),
  );
  // Gerätegebundene Einstellungen (App-Sperre) nie mitsichern
  tables.settings = (tables.settings as { key: string }[]).filter((r) => !DEVICE_ONLY_SETTINGS.includes(r.key));
  return {
    format: BACKUP_FORMAT,
    formatVersion: 1,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appName: APP.name,
    exportedAt: now.toISOString(),
    tables,
  };
}

export class BackupError extends Error {}

/** Prüft eine eingelesene Datei gründlich, bevor irgendetwas überschrieben wird. */
export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('Die Datei ist kein gültiges JSON.');
  }
  if (!data || typeof data !== 'object') throw new BackupError('Die Datei ist leer oder unlesbar.');
  const b = data as Partial<BackupFile>;
  if (b.format !== BACKUP_FORMAT) throw new BackupError('Das ist keine Sicherung dieser App.');
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion < 1)
    throw new BackupError('Die Sicherung hat keine gültige Versionsangabe.');
  if (b.schemaVersion > CURRENT_SCHEMA_VERSION)
    throw new BackupError('Die Sicherung stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.');
  if (!b.tables || typeof b.tables !== 'object') throw new BackupError('Die Sicherung enthält keine Tabellen.');
  for (const [name, rows] of Object.entries(b.tables)) {
    if (!(DATA_TABLES as readonly string[]).includes(name))
      throw new BackupError(`Unbekannte Tabelle „${name}“ in der Sicherung.`);
    if (!Array.isArray(rows)) throw new BackupError(`Tabelle „${name}“ ist beschädigt.`);
    const key = name === 'settings' ? 'key' : 'id';
    for (const row of rows) {
      if (!row || typeof row !== 'object' || typeof (row as Record<string, unknown>)[key] !== 'string')
        throw new BackupError(`Ein Eintrag in „${name}“ hat keine gültige Kennung.`);
    }
  }
  return b as BackupFile;
}

/**
 * Ersetzt alle Daten durch den Inhalt der Sicherung.
 * Vorher wird automatisch ein Schnappschuss des aktuellen Stands angelegt.
 */
export async function restoreTables(
  db: AppDB,
  tables: Record<string, unknown[]>,
  snapshotReason: string,
): Promise<void> {
  await createSnapshot(db, snapshotReason);
  await db.transaction('rw', DATA_TABLES.map((n) => db.table(n)), async () => {
    // App-Sperre dieses Geräts bleibt erhalten, egal was importiert wird
    const keep = await db.settings.bulkGet(DEVICE_ONLY_SETTINGS);
    for (const name of DATA_TABLES) {
      const t = db.table(name);
      await t.clear();
      let rows = tables[name];
      if (name === 'settings') rows = (rows ?? []).filter((r) => !DEVICE_ONLY_SETTINGS.includes((r as { key: string }).key));
      if (rows?.length) await t.bulkPut(rows);
    }
    await db.settings.bulkPut(keep.filter((r): r is NonNullable<typeof r> => !!r));
  });
}

/** Bringt ältere Sicherungen auf den aktuellen Stand. */
export function upgradeBackup(b: BackupFile): BackupFile {
  const tables = { ...b.tables };
  if (b.schemaVersion < 2 && !tables.medications?.length) tables.medications = defaultMedications();
  return { ...b, tables, schemaVersion: CURRENT_SCHEMA_VERSION };
}

export async function importBackup(db: AppDB, text: string): Promise<BackupFile> {
  const backup = upgradeBackup(parseBackup(text));
  await restoreTables(db, backup.tables, 'Automatisch vor Import einer Sicherung');
  return backup;
}

export async function restoreSnapshot(db: AppDB, snap: Snapshot): Promise<void> {
  await restoreTables(db, snap.tables, 'Automatisch vor Wiederherstellung eines Schnappschusses');
}

// ---------- CSV ----------

function cell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const LEADING = ['id', 'key', 'date', 'startDate', 'endDate', 'time', 'createdAt', 'updatedAt', 'deletedAt'];

/** CSV mit Semikolon (öffnet in deutschem Excel/LibreOffice korrekt). */
export function toCsv(rows: Record<string, unknown>[]): string {
  const keys = new Set<string>();
  rows.forEach((r) => Object.keys(r).forEach((k) => keys.add(k)));
  const cols = [
    ...LEADING.filter((k) => keys.has(k)),
    ...[...keys].filter((k) => !LEADING.includes(k)).sort(),
  ];
  const lines = [cols.join(';'), ...rows.map((r) => cols.map((c) => cell(r[c])).join(';'))];
  return lines.join('\r\n') + '\r\n';
}

/** Alle nicht-leeren Tabellen als einzelne CSV-Dateien in einem ZIP. */
export function buildCsvZip(backup: BackupFile): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  for (const [name, rows] of Object.entries(backup.tables)) {
    if (!rows.length) continue;
    files[`${name}.csv`] = strToU8('﻿' + toCsv(rows as Record<string, unknown>[]));
  }
  return zipSync(files);
}
