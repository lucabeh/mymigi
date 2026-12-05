import type { AppDB } from './db';
import { collectTables } from './db';
import { CURRENT_SCHEMA_VERSION, ENTRY_TABLES } from './schema';
import type { Snapshot } from './types';
import { newId, nowIso } from '../lib/ids';

export const MAX_SNAPSHOTS = 5;

/** Legt einen Schnappschuss aller Daten in der Datenbank selbst an. */
export async function createSnapshot(db: AppDB, reason: string): Promise<Snapshot> {
  const names = db.tables.map((t) => t.name);
  const snap: Snapshot = {
    id: newId(),
    createdAt: nowIso(),
    reason,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    tables: await db.transaction('r', db.tables.filter((t) => t.name !== 'snapshots'), () =>
      collectTables((n) => db.table(n), names),
    ),
  };
  await db.snapshots.add(snap);
  await pruneSnapshots(db);
  return snap;
}

export async function listSnapshots(db: AppDB): Promise<Snapshot[]> {
  return db.snapshots.orderBy('createdAt').reverse().toArray();
}

/** Behält nur die neuesten MAX_SNAPSHOTS Schnappschüsse. */
export async function pruneSnapshots(db: AppDB, keep = MAX_SNAPSHOTS): Promise<number> {
  const all = await listSnapshots(db);
  const old = all.slice(keep).map((s) => s.id);
  await db.snapshots.bulkDelete(old);
  return old.length;
}

/** Anzahl Tagebuch-Einträge (ohne Einstellungen und Listen wie Medikamente). */
export function countRows(tables: Record<string, unknown[]>): number {
  return Object.entries(tables)
    .filter(([name]) => (ENTRY_TABLES as readonly string[]).includes(name))
    .reduce((sum, [, rows]) => sum + rows.length, 0);
}

export const entriesLabel = (n: number) => `${n} ${n === 1 ? 'Eintrag' : 'Einträgen'}`;
