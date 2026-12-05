import { addDays, parseIsoDate } from '../lib/day';

/** Grober Tagesabschnitt – keine Pflicht-Uhrzeit. */
/**
 * 'nachtDavor' = in der Nacht NACH dem Zubettgehen → gehört zum folgenden Tag.
 * 'nachts'     = spätabends ab 22 Uhr, noch wach → gehört zum selben Tag.
 */
export const PARTS_OF_DAY = ['nachtDavor', 'morgens', 'vormittags', 'mittags', 'nachmittags', 'abends', 'nachts'] as const;
export type PartOfDay = (typeof PARTS_OF_DAY)[number];

export const PART_LABEL: Record<PartOfDay, string> = {
  nachtDavor: 'In der Nacht',
  morgens: 'Morgens',
  vormittags: 'Vormittags',
  mittags: 'Mittags',
  nachmittags: 'Nachmittags',
  abends: 'Abends',
  nachts: 'Spätabends',
};

/** Uhrzeiten zu den Abschnitten (nachts = nach 22 Uhr bis zum Tageswechsel). */
export const PART_HOURS: Record<PartOfDay, string> = {
  nachtDavor: 'nach dem Schlafengehen',
  morgens: '4–9 Uhr',
  vormittags: '9–12 Uhr',
  mittags: '12–14 Uhr',
  nachmittags: '14–18 Uhr',
  abends: '18–22 Uhr',
  nachts: 'ab 22 Uhr, noch wach',
};

const WEEKDAY = new Intl.DateTimeFormat('de-DE', { weekday: 'long' });
const WEEKDAY_SHORT = new Intl.DateTimeFormat('de-DE', { weekday: 'short' });
const DAY_MONTH = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' });

/**
 * Eindeutige Beschreibung von Tag + Abschnitt.
 * Sonntag + „In der Nacht“ = Nacht von Samstag auf Sonntag (nach dem Zubettgehen).
 * Samstag + „Spätabends“  = Samstag ab 22 Uhr, noch wach.
 */
export function whenLabel(date: string, part: PartOfDay | null, opts: { withDate?: boolean } = {}): string {
  const d = parseIsoDate(date);
  const day = opts.withDate ? `${WEEKDAY.format(d)}, ${DAY_MONTH.format(d)}` : WEEKDAY.format(d);
  if (part === 'nachtDavor') {
    const prev = parseIsoDate(addDays(date, -1));
    return `Nacht von ${WEEKDAY_SHORT.format(prev).replace('.', '')} auf ${WEEKDAY_SHORT.format(d).replace('.', '')}` +
      (opts.withDate ? ` (${DAY_MONTH.format(d)})` : '');
  }
  return part ? `${day}, ${PART_LABEL[part].toLowerCase()}` : day;
}

/** Tagesabschnitt zu einer Uhrzeit. 22–4 Uhr = nachts. */
export function partOfDayAt(at: Date): PartOfDay {
  return partOfDayForHour(at.getHours());
}
export function partOfDayForHour(h: number): PartOfDay {
  if (h >= 4 && h < 9) return 'morgens';
  if (h >= 9 && h < 12) return 'vormittags';
  if (h >= 12 && h < 14) return 'mittags';
  if (h >= 14 && h < 18) return 'nachmittags';
  if (h >= 18 && h < 22) return 'abends';
  return 'nachts';
}

export type EpisodeKind = 'migraine' | 'headache';
/** Standard ist Migräne; „headache“ = von ihr als eher Spannungskopfschmerz markiert. */
export const KIND_LABEL: Record<EpisodeKind, string> = { migraine: 'Migräne', headache: 'Spannungskopfschmerz' };

export interface Episode {
  id: string;
  kind: EpisodeKind;
  startDate: string;
  startPart: PartOfDay | null;
  /** null = läuft noch */
  endDate: string | null;
  endPart: PartOfDay | null;
  notes?: string;
  /** Schmerzorte (Kopfkarte), siehe domain/head.ts */
  locations?: string[];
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
