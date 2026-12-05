/**
 * Logischer Tag: Ein Tag beginnt erst um `dayStartHour` Uhr (Standard 4:00).
 * „Ich gehe schlafen“ um 00:40 gehört also noch zum Vortag.
 */
export function logicalDate(at: Date, dayStartHour = 4): string {
  const d = new Date(at.getFullYear(), at.getMonth(), at.getDate());
  if (at.getHours() < dayStartHour) d.setDate(d.getDate() - 1);
  return toIsoDate(d);
}

/** Lokales Datum als 'YYYY-MM-DD' (keine UTC-Verschiebung). */
export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

const DATE_FMT = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

export function formatLongDate(iso: string): string {
  return DATE_FMT.format(parseIsoDate(iso));
}

/** Ruhige Begrüßung nach Tageszeit. */
export function greeting(at: Date): string {
  const h = at.getHours();
  if (h >= 4 && h < 11) return 'Guten Morgen';
  if (h >= 11 && h < 17) return 'Guten Tag';
  if (h >= 17 && h < 22) return 'Guten Abend';
  return 'Gute Nacht';
}
