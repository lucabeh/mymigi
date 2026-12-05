import { addDays, parseIsoDate } from '../lib/day';

/** Grober Tagesabschnitt – keine Pflicht-Uhrzeit. */
export const PARTS_OF_DAY = ['morgens', 'vormittags', 'mittags', 'nachmittags', 'abends', 'nachts'] as const;
export type PartOfDay = (typeof PARTS_OF_DAY)[number];

export const PART_LABEL: Record<PartOfDay, string> = {
  morgens: 'Morgens',
  vormittags: 'Vormittags',
  mittags: 'Mittags',
  nachmittags: 'Nachmittags',
  abends: 'Abends',
  nachts: 'Nachts',
};

/** Tagesabschnitt zu einer Uhrzeit. 22–4 Uhr = nachts. */
export function partOfDayAt(at: Date): PartOfDay {
  const h = at.getHours();
  if (h >= 4 && h < 9) return 'morgens';
  if (h >= 9 && h < 12) return 'vormittags';
  if (h >= 12 && h < 14) return 'mittags';
  if (h >= 14 && h < 18) return 'nachmittags';
  if (h >= 18 && h < 22) return 'abends';
  return 'nachts';
}

export type EpisodeKind = 'migraine' | 'headache';
export const KIND_LABEL: Record<EpisodeKind, string> = { migraine: 'Migräne', headache: 'Kopfschmerz' };

export interface Episode {
  id: string;
  kind: EpisodeKind;
  startDate: string;
  startPart: PartOfDay | null;
  /** null = läuft noch */
  endDate: string | null;
  endPart: PartOfDay | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface PainEntry {
  id: string;
  episodeId: string | null;
  date: string;
  time: string | null; // 'HH:MM'
  partOfDay: PartOfDay | null;
  intensity: number; // 0–10
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

/** Skala 0–10: 0 keine, 1–3 leicht, 4–6 mittel, 7–9 stark, 10 sehr stark. */
export function intensityLabel(n: number): string {
  if (n <= 0) return 'keine';
  if (n <= 3) return 'leicht';
  if (n <= 6) return 'mittel';
  if (n <= 9) return 'stark';
  return 'sehr stark';
}
export function intensityBand(n: number): 0 | 1 | 2 | 3 | 4 {
  return n <= 0 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : n <= 9 ? 3 : 4;
}
export const STRONG_PAIN = 7;

const alive = <T extends { deletedAt?: string | null }>(x: T) => !x.deletedAt;

/** Die laufende Episode (jüngste ohne Ende), falls vorhanden. */
export function activeEpisode(eps: Episode[]): Episode | null {
  const open = eps.filter((e) => alive(e) && !e.endDate);
  open.sort((a, b) => (a.startDate < b.startDate ? 1 : a.startDate > b.startDate ? -1 : a.createdAt < b.createdAt ? 1 : -1));
  return open[0] ?? null;
}

/** Alle (logischen) Tage, die eine Episode berührt. Offene Episoden laufen bis `today`. */
export function episodeDays(ep: Episode, today: string): string[] {
  const end = ep.endDate ?? (today < ep.startDate ? ep.startDate : today);
  const days: string[] = [];
  for (let d = ep.startDate; d <= end && days.length < 400; d = addDays(d, 1)) days.push(d);
  return days;
}

/** Tag x der Episode (1-basiert). */
export function episodeDayNumber(ep: Episode, date: string): number {
  return Math.round((parseIsoDate(date).getTime() - parseIsoDate(ep.startDate).getTime()) / 86_400_000) + 1;
}

/**
 * Hinweis bei offener Episode, die mehr als drei Kalendertage umfasst
 * (über 72 Stunden ist ärztlicher Rat sinnvoll). Ohne Uhrzeit nur grob.
 */
export function isLongRunning(ep: Episode, today: string): boolean {
  return !ep.endDate && episodeDayNumber(ep, today) > 3;
}

export interface EpisodeStats {
  /** Attacken = Episoden, die im Zeitraum beginnen */
  attacks: number;
  /** Tage mit Migräne (eine Episode über 3 Tage = 3 Tage) */
  migraineDays: number;
  headacheDays: number;
}

/** Zählt Attacken und Tage getrennt, im Zeitraum [from, to] (inklusive). */
export function episodeStats(eps: Episode[], from: string, to: string, today: string): EpisodeStats {
  const mig = new Set<string>();
  const head = new Set<string>();
  let attacks = 0;
  for (const e of eps.filter(alive)) {
    if (e.kind === 'migraine' && e.startDate >= from && e.startDate <= to) attacks++;
    for (const d of episodeDays(e, today)) {
      if (d < from || d > to) continue;
      (e.kind === 'migraine' ? mig : head).add(d);
    }
  }
  // Ein Tag mit Migräne zählt nicht zusätzlich als Kopfschmerztag.
  for (const d of mig) head.delete(d);
  return { attacks, migraineDays: mig.size, headacheDays: head.size };
}

export function peakIntensity(pains: PainEntry[], episodeId: string): number | null {
  const v = pains.filter((p) => alive(p) && p.episodeId === episodeId).map((p) => p.intensity);
  return v.length ? Math.max(...v) : null;
}

export function validateEpisode(e: Pick<Episode, 'startDate' | 'endDate'>): string | null {
  if (e.endDate && e.endDate < e.startDate) return 'Das Ende liegt vor dem Beginn.';
  return null;
}
