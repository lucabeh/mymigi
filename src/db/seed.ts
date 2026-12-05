import type { Transaction } from 'dexie';
import { DEFAULT_MEDICATIONS, REMOVED_DEFAULTS, type Medication } from '../domain/meds';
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

/**
 * Version 3: Liste an ihre Medikamente anpassen.
 * Nicht genutzte alte Vorschläge werden gelöscht; wurden sie schon eingetragen, nur ausgeblendet
 * (damit alte Einträge ihren Namen behalten). Eletriptan kommt dazu, falls noch nicht vorhanden.
 */
export async function adjustMedicationsV3(tx: Transaction) {
  const meds = tx.table('medications');
  const intakes = tx.table('medIntakes');
  const all = (await meds.toArray()) as { id: string; name: string; sortOrder: number }[];
  for (const m of all.filter((x) => REMOVED_DEFAULTS.includes(x.name))) {
    const used = (await intakes.where('medicationId').equals(m.id).count()) > 0;
    if (used) await meds.update(m.id, { hidden: true, updatedAt: nowIso() });
    else await meds.delete(m.id);
  }
  if (!all.some((m) => m.name.toLowerCase() === 'eletriptan')) {
    const now = nowIso();
    await meds.add({
      id: newId(),
      name: 'Eletriptan',
      category: 'triptan',
      usualDose: '',
      hidden: false,
      sortOrder: all.reduce((x, y) => Math.max(x, y.sortOrder), -1) + 1,
      createdAt: now,
      updatedAt: now,
    });
  }
}
