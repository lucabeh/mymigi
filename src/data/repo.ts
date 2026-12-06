/**
 * Alle Schreib-/Lesezugriffe für Episoden, Schmerz und Medikamente.
 * Jede Eingabe wird sofort gespeichert.
 */
import { db, type AppDB } from '../db/db';
import { newId, nowIso } from '../lib/ids';
import { dayFor, partFor, planGoToBed, planWake, type SleepEntry } from '../domain/sleep';
import {
  activeEpisode,
  type Episode,
  type EpisodeKind,
  type PainEntry,
  type PartOfDay,
} from '../domain/episodes';
import type { IntakeReason, MedIntake, Medication } from '../domain/meds';
import type { CatalogItem, Checkin, ReliefEntry, SymptomEntry } from '../domain/tracking';

const alive = <T extends { deletedAt?: string | null }>(x: T) => !x.deletedAt;

export const episodes = (d: AppDB = db) => d.table<Episode, string>('episodes');
export const pains = (d: AppDB = db) => d.table<PainEntry, string>('painEntries');
export const intakes = (d: AppDB = db) => d.table<MedIntake, string>('medIntakes');
export const medications = (d: AppDB = db) => d.table<Medication, string>('medications');

/** Zeitpunkt „jetzt“ als logischer Tag + Uhrzeit + Tagesabschnitt (berücksichtigt Schlaf). */
export function stampNow(dayStartHour: number, now = new Date(), sleepList: SleepEntry[] = []) {
  return {
    date: dayFor(now, sleepList, dayStartHour),
    time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    partOfDay: partFor(now, sleepList) as PartOfDay,
  };
}

// ---------- Schlaf ----------

export const sleepTable = (d: AppDB = db) => d.table<SleepEntry, string>('sleep');

/** „Ich gehe schlafen“ – gibt eine Rückgängig-Funktion zurück. */
export async function goToBed(now: Date, dayStartHour: number, d: AppDB = db): Promise<() => Promise<void>> {
  const list = (await sleepTable(d).toArray()).filter(alive);
  const plan = planGoToBed(list, now, dayStartHour);
  const stamp = nowIso();
  if (plan.kind === 'update') {
    const before = (await sleepTable(d).get(plan.id))!;
    await sleepTable(d).update(plan.id, { bedtime: now.toISOString(), updatedAt: stamp });
    return async () => void (await sleepTable(d).update(plan.id, { bedtime: before.bedtime }));
  }
  const id = newId();
  await sleepTable(d).add({ id, date: plan.date, bedtime: now.toISOString(), wakeTime: null, quality: null, createdAt: stamp, updatedAt: stamp });
  return async () => void (await sleepTable(d).delete(id));
}

/** „Ich bin wach“ – gibt eine Rückgängig-Funktion zurück. */
export async function wakeUp(now: Date, dayStartHour: number, d: AppDB = db): Promise<() => Promise<void>> {
  const list = (await sleepTable(d).toArray()).filter(alive);
  const plan = planWake(list, now, dayStartHour);
  const stamp = nowIso();
  if (plan.kind === 'update') {
    const before = (await sleepTable(d).get(plan.id))!;
    await sleepTable(d).update(plan.id, { wakeTime: now.toISOString(), updatedAt: stamp });
    return async () => void (await sleepTable(d).update(plan.id, { wakeTime: before.wakeTime }));
  }
  const id = newId();
  await sleepTable(d).add({ id, date: plan.date, bedtime: null, wakeTime: now.toISOString(), quality: null, createdAt: stamp, updatedAt: stamp });
  return async () => void (await sleepTable(d).delete(id));
}

export async function updateSleep(id: string, patch: Partial<SleepEntry>, d: AppDB = db) {
  await sleepTable(d).update(id, { ...patch, updatedAt: nowIso() });
}

// ---------- Episoden ----------

export async function getActiveEpisode(d: AppDB = db): Promise<Episode | null> {
  return activeEpisode(await episodes(d).filter((e) => !e.endDate).toArray());
}

export async function startEpisode(
  input: {
    kind: EpisodeKind;
    startDate: string;
    startPart: PartOfDay | null;
    endDate?: string | null;
    endPart?: PartOfDay | null;
    locations?: string[];
  },
  d: AppDB = db,
): Promise<Episode> {
  const now = nowIso();
  const ep: Episode = {
    id: newId(),
    kind: input.kind,
    startDate: input.startDate,
    startPart: input.startPart,
    endDate: input.endDate ?? null,
    endPart: input.endPart ?? null,
    notes: '',
    locations: input.locations ?? [],
    createdAt: now,
    updatedAt: now,
  };
  await episodes(d).add(ep);
  return ep;
}

export async function updateEpisode(id: string, patch: Partial<Episode>, d: AppDB = db) {
  await episodes(d).update(id, { ...patch, updatedAt: nowIso() });
}

export async function endEpisode(id: string, endDate: string, endPart: PartOfDay | null, d: AppDB = db) {
  await updateEpisode(id, { endDate, endPart }, d);
}

/** Löscht Episode samt zugehöriger Schmerz-Einträge (Soft-Delete, rückgängig machbar). */
export async function softDeleteEpisode(id: string, d: AppDB = db): Promise<() => Promise<void>> {
  const stamp = nowIso();
  const painIds = (await pains(d).where('episodeId').equals(id).filter(alive).primaryKeys()) as string[];
  await d.transaction('rw', [episodes(d), pains(d)], async () => {
    await episodes(d).update(id, { deletedAt: stamp });
    for (const p of painIds) await pains(d).update(p, { deletedAt: stamp });
  });
  return async () => {
    await d.transaction('rw', [episodes(d), pains(d)], async () => {
      await episodes(d).update(id, { deletedAt: null });
      for (const p of painIds) await pains(d).update(p, { deletedAt: null });
    });
  };
}

// ---------- Schmerz ----------

export async function addPain(
  input: { intensity: number; date: string; time: string | null; partOfDay: PartOfDay | null; episodeId: string | null },
  d: AppDB = db,
): Promise<PainEntry> {
  const now = nowIso();
  const p: PainEntry = { id: newId(), ...input, createdAt: now, updatedAt: now };
  await pains(d).add(p);
  return p;
}

// ---------- Medikamente ----------

export async function listMedications(d: AppDB = db, includeHidden = false): Promise<Medication[]> {
  const all = (await medications(d).orderBy('sortOrder').toArray()).filter(alive);
  return includeHidden ? all : all.filter((m) => !m.hidden);
}

export async function saveMedication(m: Partial<Medication> & { name: string }, d: AppDB = db): Promise<Medication> {
  const now = nowIso();
  if (m.id) {
    await medications(d).update(m.id, { ...m, updatedAt: now });
    return (await medications(d).get(m.id))!;
  }
  const max = (await medications(d).toArray()).reduce((x, y) => Math.max(x, y.sortOrder), -1);
  const med: Medication = {
    id: newId(),
    name: m.name.trim(),
    category: m.category ?? 'other',
    usualDose: m.usualDose ?? '',
    hidden: false,
    sortOrder: max + 1,
    createdAt: now,
    updatedAt: now,
  };
  await medications(d).add(med);
  return med;
}

export async function addIntake(
  input: {
    medicationId: string;
    dose: string;
    reason: IntakeReason;
    date: string;
    time: string | null;
    partOfDay: PartOfDay | null;
    episodeId: string | null;
  },
  d: AppDB = db,
): Promise<MedIntake> {
  const now = nowIso();
  const i: MedIntake = { id: newId(), ...input, effect: null, sideEffects: '', createdAt: now, updatedAt: now };
  await intakes(d).add(i);
  return i;
}

export async function updateIntake(id: string, patch: Partial<MedIntake>, d: AppDB = db) {
  await intakes(d).update(id, { ...patch, updatedAt: nowIso() });
}

export async function updatePain(id: string, patch: Partial<PainEntry>, d: AppDB = db) {
  await pains(d).update(id, { ...patch, updatedAt: nowIso() });
}

// ---------- Lesen ----------

export async function allEpisodes(d: AppDB = db) {
  return (await episodes(d).toArray()).filter(alive);
}
export async function allPains(d: AppDB = db) {
  return (await pains(d).toArray()).filter(alive);
}
export async function allIntakes(d: AppDB = db) {
  return (await intakes(d).toArray()).filter(alive);
}

// ---------- Symptome, Selbsthilfe, Check-in ----------

export const symptomCatalog = (d: AppDB = db) => d.table<CatalogItem, string>('symptoms');
export const reliefCatalog = (d: AppDB = db) => d.table<CatalogItem, string>('reliefMeasures');
export const symptomEntries = (d: AppDB = db) => d.table<SymptomEntry, string>('symptomEntries');
export const reliefEntries = (d: AppDB = db) => d.table<ReliefEntry, string>('reliefEntries');
export const checkins = (d: AppDB = db) => d.table<Checkin, string>('checkins');

export async function listCatalog(table: 'symptoms' | 'reliefMeasures', includeHidden = false, d: AppDB = db) {
  const all = (await d.table<CatalogItem, string>(table).orderBy('sortOrder').toArray()).filter(alive);
  return includeHidden ? all : all.filter((x) => !x.hidden);
}

export async function saveCatalogItem(table: 'symptoms' | 'reliefMeasures', item: Partial<CatalogItem> & { name: string }, d: AppDB = db) {
  const t = d.table<CatalogItem, string>(table);
  const now = nowIso();
  if (item.id) return void (await t.update(item.id, { ...item, updatedAt: now }));
  const max = (await t.toArray()).reduce((x, y) => Math.max(x, y.sortOrder), -1);
  await t.add({ id: newId(), name: item.name.trim(), group: item.group ?? 'other', withBody: !!item.withBody, hidden: false, sortOrder: max + 1, createdAt: now, updatedAt: now });
}

type Stamp = { date: string; time: string | null; partOfDay: string | null };

export async function addSymptoms(
  items: { symptomId: string; level: number | null; bodyRegions: string[] }[],
  at: Stamp,
  episodeId: string | null,
  d: AppDB = db,
) {
  const now = nowIso();
  await symptomEntries(d).bulkAdd(items.map((i) => ({ id: newId(), ...i, ...at, episodeId, createdAt: now, updatedAt: now })));
}

export async function addRelief(measureId: string, at: Stamp, episodeId: string | null, painBefore: number | null, d: AppDB = db) {
  const now = nowIso();
  const r: ReliefEntry = { id: newId(), measureId, ...at, episodeId, painBefore, painAfter: null, rating: null, createdAt: now, updatedAt: now };
  await reliefEntries(d).add(r);
  return r;
}

export async function updateRelief(id: string, patch: Partial<ReliefEntry>, d: AppDB = db) {
  await reliefEntries(d).update(id, { ...patch, updatedAt: nowIso() });
}

export async function saveCheckin(input: Partial<Checkin> & Stamp, d: AppDB = db): Promise<string> {
  const now = nowIso();
  const { id: existingId, ...c } = input;
  if (existingId) {
    await checkins(d).update(existingId, { ...c, updatedAt: now });
    return existingId;
  }
  const id = newId();
  await checkins(d).add({ mood: null, energy: null, stress: null, note: '', ...c, id, createdAt: now, updatedAt: now } as Checkin);
  return id;
}

export async function allSymptomEntries(d: AppDB = db) {
  return (await symptomEntries(d).toArray()).filter(alive);
}
export async function allReliefEntries(d: AppDB = db) {
  return (await reliefEntries(d).toArray()).filter(alive);
}
export async function allCheckins(d: AppDB = db) {
  return (await checkins(d).toArray()).filter(alive);
}

/** Prophylaxe-Termin als erledigt protokollieren. */
export async function logProphylaxis(date: string, name: string, d: AppDB = db) {
  const now = nowIso();
  await d.table('appointments').add({ id: newId(), kind: 'prophylaxis', date, name, done: true, createdAt: now, updatedAt: now });
}
