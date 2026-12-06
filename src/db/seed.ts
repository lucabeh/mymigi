import type { Transaction } from 'dexie';
import { DEFAULT_MEDICATIONS, REMOVED_DEFAULTS, type Medication } from '../domain/meds';
import { newId, nowIso } from '../lib/ids';
import { DEFAULT_RELIEF, DEFAULT_SYMPTOMS, REMOVED_RELIEF, groupOf } from '../domain/tracking';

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
  await seedTrackingCatalogs(tx);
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

function catalogRows(names: { name: string; group?: string; withBody?: boolean }[]) {
  const now = nowIso();
  return names.map((n, i) => ({ id: newId(), name: n.name, group: n.group ?? 'other', withBody: !!n.withBody, hidden: false, sortOrder: i, createdAt: now, updatedAt: now }));
}

/** Version 4: Symptome und Selbsthilfe-Maßnahmen vorbelegen (falls leer). */
export async function seedTrackingCatalogs(tx: Transaction) {
  const sym = tx.table('symptoms');
  if ((await sym.count()) === 0) await sym.bulkAdd(catalogRows(DEFAULT_SYMPTOMS));
  const rel = tx.table('reliefMeasures');
  if ((await rel.count()) === 0) await rel.bulkAdd(catalogRows(DEFAULT_RELIEF));
}

/**
 * Version 5: Gruppen zuordnen; Selbsthilfe ohne Akupressur/Pfefferminzöl,
 * „Duschen / Baden“ getrennt. Bereits genutzte Einträge werden nur ausgeblendet.
 */
export async function regroupCatalogsV5(tx: Transaction) {
  for (const table of ['symptoms', 'reliefMeasures'] as const) {
    const t = tx.table(table);
    for (const item of (await t.toArray()) as { id: string; name: string; group?: string }[]) {
      if (!item.group) await t.update(item.id, { group: groupOf(item.name, table) });
    }
  }
  const rel = tx.table('reliefMeasures');
  const entries = tx.table('reliefEntries');
  const all = (await rel.toArray()) as { id: string; name: string; sortOrder: number }[];
  for (const m of all.filter((x) => REMOVED_RELIEF.includes(x.name))) {
    if ((await entries.where('measureId').equals(m.id).count()) > 0) await rel.update(m.id, { hidden: true });
    else await rel.delete(m.id);
  }
  let order = all.reduce((x, y) => Math.max(x, y.sortOrder), -1);
  const now = nowIso();
  for (const name of ['Duschen', 'Baden']) {
    if (!all.some((x) => x.name === name)) {
      await rel.add({ id: newId(), name, group: 'temp', withBody: false, hidden: false, sortOrder: ++order, createdAt: now, updatedAt: now });
    }
  }
}
