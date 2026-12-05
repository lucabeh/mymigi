import type { AppDB } from './db';
import type { BaseRecord } from './types';
import { nowIso } from '../lib/ids';

export const UNDO_WINDOW_MS = 10_000;

/** Markiert einen Eintrag als gelöscht (bleibt wiederherstellbar). */
export async function softDelete(db: AppDB, table: string, id: string): Promise<void> {
  await db.table<BaseRecord, string>(table).update(id, { deletedAt: nowIso() });
}

export async function undoDelete(db: AppDB, table: string, id: string): Promise<void> {
  await db.table<BaseRecord, string>(table).update(id, { deletedAt: null });
}

export function isActive(r: BaseRecord): boolean {
  return !r.deletedAt;
}

/** Entfernt endgültig, was länger als `days` Tage als gelöscht markiert ist. */
export async function purgeDeleted(db: AppDB, tables: readonly string[], days = 30, now = new Date()) {
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString();
  let removed = 0;
  for (const name of tables) {
    const t = db.table<BaseRecord, string>(name);
    const ids = (await t.filter((r) => !!r.deletedAt && r.deletedAt < cutoff).primaryKeys()) as string[];
    await t.bulkDelete(ids);
    removed += ids.length;
  }
  return removed;
}
