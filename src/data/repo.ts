/**
 * Alle Schreib-/Lesezugriffe für Episoden, Schmerz und Medikamente.
 * Jede Eingabe wird sofort gespeichert.
 */
import { db, type AppDB } from '../db/db';
import { newId, nowIso } from '../lib/ids';
import { logicalDate } from '../lib/day';
import {
  activeEpisode,
  partOfDayAt,
  type Episode,
  type EpisodeKind,
  type PainEntry,
  type PartOfDay,
} from '../domain/episodes';
import type { IntakeReason, MedIntake, Medication } from '../domain/meds';

const alive = <T extends { deletedAt?: string | null }>(x: T) => !x.deletedAt;

export const episodes = (d: AppDB = db) => d.table<Episode, string>('episodes');
export const pains = (d: AppDB = db) => d.table<PainEntry, string>('painEntries');
export const intakes = (d: AppDB = db) => d.table<MedIntake, string>('medIntakes');
export const medications = (d: AppDB = db) => d.table<Medication, string>('medications');

/** Zeitpunkt „jetzt“ als logischer Tag + Uhrzeit + Tagesabschnitt. */
export function stampNow(dayStartHour: number, now = new Date()) {
  return {
    date: logicalDate(now, dayStartHour),
    time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    partOfDay: partOfDayAt(now) as PartOfDay,
  };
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
