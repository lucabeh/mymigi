/**
 * Medikamente. Die App empfiehlt NIEMALS Dosierungen und ändert keine Pläne –
 * sie zählt nur, was eingetragen wurde.
 */
export type MedCategory = 'triptan' | 'simple' | 'combination' | 'prophylaxis' | 'other';

export const CATEGORY_LABEL: Record<MedCategory, string> = {
  triptan: 'Triptan',
  simple: 'Einfaches Schmerzmittel / NSAR',
  combination: 'Kombinationspräparat',
  prophylaxis: 'Prophylaxe',
  other: 'Sonstiges',
};

export interface Medication {
  id: string;
  name: string;
  category: MedCategory;
  /** Selbst eingetragene übliche Dosis (Text), wird beim Eintragen vorbelegt */
  usualDose: string;
  hidden: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export type IntakeReason = 'migraine' | 'headache' | 'period' | 'other';
export const REASON_LABEL: Record<IntakeReason, string> = {
  migraine: 'Migräne',
  headache: 'Kopfschmerz',
  period: 'Periode (vorbeugend)',
  other: 'Anderes',
};

/** Wirkung in 6 Stufen, später ergänzbar (null = noch nicht bewertet). */
export const EFFECT_LABELS = ['keine', 'kaum', 'etwas', 'deutlich', 'gut', 'vollständig'] as const;

export interface MedIntake {
  id: string;
  medicationId: string;
  episodeId: string | null;
  date: string;
  time: string | null;
  partOfDay: string | null;
  dose: string;
  reason: IntakeReason;
  effect: number | null; // 0–5
  sideEffects: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

/** Vorbelegte, frei änderbare Liste (ohne Dosis – die trägt sie selbst ein). */
export const DEFAULT_MEDICATIONS: Pick<Medication, 'name' | 'category'>[] = [
  { name: 'Naproxen', category: 'simple' },
  { name: 'Ibuprofen', category: 'simple' },
  { name: 'Eletriptan', category: 'triptan' },
];

/** Früher vorbelegt, von ihr nicht genutzt (werden in Version 3 entfernt bzw. ausgeblendet). */
export const REMOVED_DEFAULTS = ['Paracetamol', 'Sumatriptan', 'Rizatriptan'];

// ---------- Übergebrauch (ICHD-3, 8.2) ----------
// Triptane / Kombinationspräparate: an ≥10 Tagen pro Monat
// Einfache Schmerzmittel (inkl. NSAR, Paracetamol): an ≥15 Tagen pro Monat
// Verschiedene Klassen zusammen: an ≥10 Tagen pro Monat
// (Diagnostisch erst relevant, wenn das über mehr als 3 Monate regelmäßig so ist.)
export const THRESHOLD = { triptan: 10, simple: 15, any: 10 } as const;
export const EARLY_WARNING = 2; // sanfter Hinweis ab 2 Tagen vor der Schwelle

export interface OveruseCount {
  triptanDays: number; // Triptane + Kombinationspräparate
  simpleDays: number;
  anyAcuteDays: number; // Tage mit irgendeinem Akutmittel
}

export function countMedDays(
  intakes: MedIntake[],
  meds: Medication[],
  from: string,
  to: string,
): OveruseCount {
  const cat = new Map(meds.map((m) => [m.id, m.category]));
  const t = new Set<string>();
  const s = new Set<string>();
  const any = new Set<string>();
  for (const i of intakes) {
    if (i.deletedAt || i.date < from || i.date > to) continue;
    const c = cat.get(i.medicationId) ?? 'other';
    if (c === 'triptan' || c === 'combination') t.add(i.date);
    else if (c === 'simple') s.add(i.date);
    else continue;
    any.add(i.date);
  }
  return { triptanDays: t.size, simpleDays: s.size, anyAcuteDays: any.size };
}

export type OveruseLevel = 'none' | 'approaching' | 'reached';
export interface OveruseHint {
  level: OveruseLevel;
  text: string;
}

/** Ruhige, nicht dramatisierende Einordnung. */
export function overuseHint(c: OveruseCount): OveruseHint {
  const checks: { days: number; limit: number; what: string }[] = [
    { days: c.triptanDays, limit: THRESHOLD.triptan, what: 'Triptane oder Kombinationspräparate' },
    { days: c.simpleDays, limit: THRESHOLD.simple, what: 'einfache Schmerzmittel' },
  ];
  // „Mehrere Klassen zusammen“ nur, wenn wirklich mehrere Klassen genommen wurden.
  if (c.triptanDays > 0 && c.simpleDays > 0)
    checks.push({ days: c.anyAcuteDays, limit: THRESHOLD.any, what: 'Akutmedikamente verschiedener Art' });
  const reached = checks.find((x) => x.days >= x.limit);
  if (reached)
    return {
      level: 'reached',
      text: `Diesen Monat an ${reached.days} Tagen ${reached.what}. Wenn das über mehrere Monate so bleibt, kann häufige Einnahme selbst Kopfschmerzen begünstigen – ein guter Punkt fürs nächste Arztgespräch.`,
    };
  const close = checks.find((x) => x.days >= x.limit - EARLY_WARNING);
  if (close)
    return {
      level: 'approaching',
      text: `Diesen Monat an ${close.days} Tagen ${close.what}. Nur zur Orientierung: Als Richtwert gelten ${close.limit} Tage pro Monat.`,
    };
  return { level: 'none', text: '' };
}
