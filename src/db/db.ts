import Dexie, { type Table, type Transaction } from 'dexie';
import { DB_NAME } from '../config/app';
import { DATA_TABLES, SCHEMA_VERSIONS, type SchemaVersion } from './schema';
import type { BaseRecord, SettingRow, Snapshot } from './types';
import { newId, nowIso } from '../lib/ids';
import { seedCatalogs } from './seed';

export class AppDB extends Dexie {
  settings!: Table<SettingRow, string>;
  snapshots!: Table<Snapshot, string>;

  constructor(name: string = DB_NAME, versions: SchemaVersion[] = SCHEMA_VERSIONS) {
    super(name);
    applySchema(this, versions);
    // Frische Installation: Kataloge vorbelegen.
    this.on('populate', (tx) => seedCatalogs(tx));
  }

  /** Tabelle per Name (für generischen Zugriff bei Backup/Import). */
  data(name: string): Table<BaseRecord | SettingRow, string> {
    return this.table(name);
  }
}

/** Liest alle Datentabellen, die in einer Transaktion/DB vorhanden sind. */
export async function collectTables(
  get: (name: string) => { toArray(): Promise<unknown[]> },
  available: string[],
): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {};
  for (const name of available) {
    if (name === 'snapshots') continue;
    out[name] = await get(name).toArray();
  }
  return out;
}

/**
 * Registriert alle Schema-Versionen. Für jede Version > 1 wird VOR der
 * eigentlichen Migration ein Schnappschuss aller Daten gespeichert.
 * (Bei einer frischen Installation läuft kein Upgrade – es gibt nichts zu sichern.)
 */
export function applySchema(db: Dexie, versions: SchemaVersion[]): void {
  for (const v of versions) {
    const ver = db.version(v.version).stores(v.stores);
    if (v.version > 1) {
      ver.upgrade(async (tx: Transaction) => {
        const storeNames = Array.from(tx.storeNames);
        const tables = await collectTables((n) => tx.table(n), storeNames);
        await tx.table('snapshots').add({
          id: newId(),
          createdAt: nowIso(),
          reason: `Automatisch vor Migration auf Version ${v.version}`,
          schemaVersion: v.version - 1,
          tables,
        } satisfies Snapshot);
        if (v.upgrade) await v.upgrade(tx);
      });
    }
  }
}

export const db = new AppDB();

export { DATA_TABLES };
