/**
 * Schlaf und Tagesgrenze.
 *
 * „Ich gehe schlafen“ schließt den Tag ab: Alles danach gehört zum nächsten Tag –
 * egal ob um 22:00 oder 00:30 getippt. Ohne Schlaf-Eintrag gilt der feste
 * Tageswechsel (Standard 4:00).
 */
import { addDays, logicalDate } from '../lib/day';
import { partOfDayForHour, type PartOfDay } from './episodes';

export interface SleepEntry {
  id: string;
  /** Der Tag, der mit dem Schlafengehen endet. */
  date: string;
  bedtime: string | null; // ISO-Zeitpunkt
  wakeTime: string | null; // ISO-Zeitpunkt
  quality?: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

/** Ohne „Ich bin wach“ gilt eine Nacht nach so vielen Stunden als vorbei. */
export const MAX_SESSION_HOURS = 16;
/** Doppelklick-Schutz */
export const DOUBLE_TAP_MINUTES = 15;

const t = (iso: string) => new Date(iso).getTime();
const alive = (s: SleepEntry) => !s.deletedAt;
const H = 3_600_000;

/** Nacht, in der der Zeitpunkt liegt (nach dem Zubettgehen, vor dem Aufwachen). */
export function sessionAt(sleeps: SleepEntry[], at: Date): SleepEntry | null {
  const x = at.getTime();
  const hits = sleeps.filter((s) => {
    if (!alive(s) || !s.bedtime) return false;
    const end = s.wakeTime ? t(s.wakeTime) : t(s.bedtime) + MAX_SESSION_HOURS * H;
    return t(s.bedtime) <= x && x < end;
  });
  hits.sort((a, b) => t(b.bedtime!) - t(a.bedtime!));
  return hits[0] ?? null;
}

/** Offene Nacht (zu Bett gegangen, noch nicht aufgewacht). */
export function openSession(sleeps: SleepEntry[], at: Date): SleepEntry | null {
  const s = sessionAt(sleeps, at);
  return s && !s.wakeTime ? s : null;
}

/** Zu welchem Tag gehört ein Zeitpunkt? */
export function dayFor(at: Date, sleeps: SleepEntry[], dayStartHour: number): string {
  const s = sessionAt(sleeps, at);
  return s ? addDays(s.date, 1) : logicalDate(at, dayStartHour);
}

/** Tagesabschnitt; nach dem Zubettgehen zwischen 22 und 4 Uhr = „In der Nacht“ (des Folgetags). */
export function partFor(at: Date, sleeps: SleepEntry[]): PartOfDay {
  const h = at.getHours();
  if (sessionAt(sleeps, at) && (h >= 22 || h < 4)) return 'nachtDavor';
  return partOfDayForHour(h);
}

export type SleepPlan =
  | { kind: 'create'; date: string }
  | { kind: 'update'; id: string };

/** „Ich gehe schlafen“: in einer offenen Nacht nur die Zeit aktualisieren (kein Duplikat). */
export function planGoToBed(sleeps: SleepEntry[], at: Date, dayStartHour: number): SleepPlan {
  const open = openSession(sleeps, at);
  if (open) return { kind: 'update', id: open.id };
  return { kind: 'create', date: logicalDate(at, dayStartHour) };
}

/** „Ich bin wach“: offene Nacht beenden; zweimal innerhalb von 15 min aktualisiert statt dupliziert. */
export function planWake(sleeps: SleepEntry[], at: Date, dayStartHour: number): SleepPlan {
  const open = openSession(sleeps, at);
  if (open) return { kind: 'update', id: open.id };
  const recent = sleeps.find(
    (s) => alive(s) && s.wakeTime && at.getTime() - t(s.wakeTime) >= 0 && at.getTime() - t(s.wakeTime) < DOUBLE_TAP_MINUTES * 60_000,
  );
  if (recent) return { kind: 'update', id: recent.id };
  // Aufgewacht ohne „schlafen“ getippt zu haben: die Nacht davor
  return { kind: 'create', date: addDays(logicalDate(at, dayStartHour), -1) };
}

/** Schlafdauer in Minuten, auch über Mitternacht. */
export function sleepMinutes(bedtime: string, wakeTime: string): number {
  return Math.round((t(wakeTime) - t(bedtime)) / 60_000);
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Die zuletzt beendete Nacht vor `day` (für „Letzte Nacht: …“). */
export function lastNight(sleeps: SleepEntry[], day: string): SleepEntry | null {
  return sleeps.filter((s) => alive(s) && s.date === addDays(day, -1))[0] ?? null;
}
