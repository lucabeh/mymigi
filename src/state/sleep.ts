import { signal } from '@preact/signals';
import { liveQuery } from 'dexie';
import { db } from '../db/db';
import { dayFor, partFor, type SleepEntry } from '../domain/sleep';
import { settings } from './app';

/** Alle Schlaf-Einträge (live) – bestimmen, wo ein Tag endet. */
export const sleeps = signal<SleepEntry[]>([]);

export function initSleep() {
  liveQuery(async () => (await db.table<SleepEntry, string>('sleep').toArray()).filter((s) => !s.deletedAt)).subscribe({
    next: (v) => (sleeps.value = v),
    error: (e) => console.error(e),
  });
}

/** Aktueller Tag – berücksichtigt „Ich gehe schlafen“. */
export function currentDay(now = new Date()): string {
  return dayFor(now, sleeps.value, settings.value.dayStartHour);
}

/** „Jetzt“ als Tag + Uhrzeit + Tagesabschnitt. */
export function stampCurrent(now = new Date()) {
  return {
    date: currentDay(now),
    time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    partOfDay: partFor(now, sleeps.value),
  };
}
