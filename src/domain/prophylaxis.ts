/**
 * Prophylaxe-Termine und Rezept-Vorrat. Die App plant nichts medizinisch –
 * sie rechnet nur mit den Werten, die sie selbst einträgt.
 */
import { addDays, parseIsoDate } from '../lib/day';

export type RxStatus = 'none' | 'ordered';

export interface ProphylaxisPlan {
  name: string; // z. B. Präparat
  form: string; // z. B. „Spritze (selbst)“
  intervalDays: number; // Standard 28
  nextDate: string; // nächster Termin
  leadDays: number; // Rezept so viele Tage vorher besorgen (Standard 14)
  perPrescription: number; // Dosen pro Rezept (1 = monatlich, 3 = Vierteljahr)
  atHome: number; // Dosen zu Hause
  reserve: number; // so viele sollen zusätzlich immer da sein
  rxStatus: RxStatus;
  rxPlannedFor: string | null; // „erledige ich am …“
}

export const DEFAULT_PLAN: Omit<ProphylaxisPlan, 'name' | 'nextDate'> = {
  form: 'Spritze (selbst)',
  intervalDays: 28,
  leadDays: 14,
  perPrescription: 1,
  atHome: 0,
  reserve: 0,
  rxStatus: 'none',
  rxPlannedFor: null,
};

/** Die nächsten n Termine ab nextDate. */
export function upcoming(plan: Pick<ProphylaxisPlan, 'nextDate' | 'intervalDays'>, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(plan.nextDate, i * plan.intervalDays));
}

/** Erster Termin, für den (nach Abzug der Reserve) keine Dosis mehr da ist. */
export function firstUncovered(plan: ProphylaxisPlan): string {
  const usable = Math.max(0, plan.atHome - plan.reserve);
  return addDays(plan.nextDate, usable * plan.intervalDays);
}

/** Bis wann das nächste Rezept besorgt sein sollte. */
export function rxDueDate(plan: ProphylaxisPlan): string {
  return addDays(firstUncovered(plan), -plan.leadDays);
}

const daysBetween = (a: string, b: string) => Math.round((parseIsoDate(b).getTime() - parseIsoDate(a).getTime()) / 86_400_000);

export type RxState = { kind: 'overdue'; since: string; days: number } | { kind: 'soon'; due: string; days: number } | { kind: 'ok'; due: string; days: number };

/** Rezept-Lage heute: überfällig, bald (≤ 7 Tage) oder noch Zeit. */
export function rxState(plan: ProphylaxisPlan, today: string): RxState {
  const due = rxDueDate(plan);
  const d = daysBetween(today, due);
  if (d < 0) return { kind: 'overdue', since: due, days: -d };
  if (d <= 7) return { kind: 'soon', due, days: d };
  return { kind: 'ok', due, days: d };
}

export type DoseState = { kind: 'today' } | { kind: 'overdue'; days: number } | { kind: 'upcoming'; days: number };
export function doseState(plan: ProphylaxisPlan, today: string): DoseState {
  const d = daysBetween(today, plan.nextDate);
  if (d === 0) return { kind: 'today' };
  if (d < 0) return { kind: 'overdue', days: -d };
  return { kind: 'upcoming', days: d };
}

/** Termin hat stattgefunden: eine Dosis weniger, nächster Termin ab dem tatsächlichen Datum. */
export function markDone(plan: ProphylaxisPlan, actualDate: string): ProphylaxisPlan {
  return { ...plan, atHome: Math.max(0, plan.atHome - 1), nextDate: addDays(actualDate, plan.intervalDays) };
}

/** Rezept eingelöst / Medikament erhalten: Vorrat steigt, Status beginnt von vorn. */
export function markReceived(plan: ProphylaxisPlan): ProphylaxisPlan {
  return { ...plan, atHome: plan.atHome + plan.perPrescription, rxStatus: 'none', rxPlannedFor: null };
}

/** Kalenderdatei (.ics) für einen ganztägigen Termin. */
export function icsEvent(title: string, date: string, uid: string, description = ''): string {
  const d = date.replaceAll('-', '');
  const end = addDays(date, 1).replaceAll('-', '');
  const esc = (s: string) => s.replace(/[\\,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//migraine-app//DE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${esc(title)}`,
    description ? `DESCRIPTION:${esc(description)}` : '',
    'BEGIN:VALARM',
    'TRIGGER:-PT15H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

/** Link „In Google Kalender eintragen“ (öffnet Google Kalender mit vorausgefülltem Termin). */
export function googleCalendarUrl(title: string, date: string): string {
  const d = date.replaceAll('-', '');
  const end = addDays(date, 1).replaceAll('-', '');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${d}/${end}`;
}
