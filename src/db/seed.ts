import type { Transaction } from 'dexie';
import { DEFAULT_MEDICATIONS, type Medication } from '../domain/meds';
import { newId, nowIso } from '../lib/ids';

export function defaultMedications(): Medication[] {
  const now = nowIso();
  return DEFAULT_MEDICATIONS.map((m, i) => ({
    id: newId(),
    name: m.name,
    category: m.category,
    usualDose: '',
    hidden: false,
    sortOrder: i,
    createdAt: now,
    updatedAt: now,
  }));
}

/** Füllt leere Kataloge mit Vorschlägen (alles frei änderbar). */
export async function seedCatalogs(tx: Transaction) {
  const meds = tx.table('medications');
  if ((await meds.count()) === 0) await meds.bulkAdd(defaultMedications());
}
