/** Symptome, Selbsthilfe, Check-in – Datentypen und Vorschlagslisten (alles frei änderbar). */

export interface CatalogItem {
  id: string;
  name: string;
  /** Symptom mit Körperstellen (z. B. Kribbeln) */
  withBody?: boolean;
  hidden: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export const DEFAULT_SYMPTOMS: { name: string; withBody?: boolean }[] = [
  { name: 'Übelkeit' },
  { name: 'Erbrechen' },
  { name: 'Lichtempfindlich' },
  { name: 'Lärmempfindlich' },
  { name: 'Geruchsempfindlich' },
  { name: 'Aura / Sehstörung' },
  { name: 'Kribbeln', withBody: true },
  { name: 'Taubheitsgefühl', withBody: true },
  { name: 'Schwindel' },
  { name: 'Nacken verspannt' },
  { name: 'Müde / erschöpft' },
  { name: 'Konzentration schwer' },
  { name: 'Wortfindung schwer' },
  { name: 'Häufiges Gähnen' },
  { name: 'Heißhunger' },
  { name: 'Reizbar / gedrückt' },
  { name: 'Kälte- / Wärmegefühl' },
];

export const BODY_REGIONS = [
  { id: 'face_l', label: 'Gesicht links' },
  { id: 'face_r', label: 'Gesicht rechts' },
  { id: 'mouth', label: 'Mund / Zunge' },
  { id: 'arm_l', label: 'Arm links' },
  { id: 'arm_r', label: 'Arm rechts' },
  { id: 'hand_l', label: 'Hand links' },
  { id: 'hand_r', label: 'Hand rechts' },
  { id: 'leg_l', label: 'Bein links' },
  { id: 'leg_r', label: 'Bein rechts' },
  { id: 'foot_l', label: 'Fuß links' },
  { id: 'foot_r', label: 'Fuß rechts' },
] as const;
export const bodyLabel = (id: string) => BODY_REGIONS.find((r) => r.id === id)?.label ?? id;

export const SYMPTOM_LEVELS = ['leicht', 'mittel', 'stark'] as const;

export interface SymptomEntry {
  id: string;
  symptomId: string;
  episodeId: string | null;
  date: string;
  time: string | null;
  partOfDay: string | null;
  /** 1–3 (leicht/mittel/stark), optional */
  level: number | null;
  bodyRegions: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export const DEFAULT_RELIEF = [
  'Dunkler Raum',
  'Hinlegen / Schlafen',
  'Kühlen',
  'Wärme',
  'Trinken',
  'Etwas essen',
  'Frische Luft',
  'Stille',
  'Massage',
  'Akupressur',
  'Pfefferminzöl',
  'Duschen / Baden',
  'Atemübung',
  'Entspannung',
  'Koffein',
];

/** „Hat geholfen?“ in 5 Stufen, später ergänzbar */
export const RELIEF_RATINGS = ['gar nicht', 'kaum', 'etwas', 'gut', 'sehr gut'] as const;

export interface ReliefEntry {
  id: string;
  measureId: string;
  episodeId: string | null;
  date: string;
  time: string | null;
  partOfDay: string | null;
  painBefore: number | null;
  painAfter: number | null;
  rating: number | null; // 0–4
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface Checkin {
  id: string;
  date: string;
  time: string | null;
  partOfDay: string | null;
  /** alles optional, 0–10 */
  mood: number | null;
  energy: number | null;
  stress: number | null;
  note: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export const CHECKIN_SCALES = {
  mood: { label: 'Befinden', low: 'schlecht', high: 'sehr gut', words: ['sehr schlecht', 'schlecht', 'mäßig', 'okay', 'gut', 'sehr gut'] },
  energy: { label: 'Energie', low: 'leer', high: 'voller Energie', words: ['leer', 'sehr wenig', 'wenig', 'mittel', 'gut', 'viel'] },
  stress: { label: 'Stress', low: 'entspannt', high: 'sehr gestresst', words: ['entspannt', 'ruhig', 'etwas', 'spürbar', 'hoch', 'sehr hoch'] },
} as const;

/** Wort zu einem Wert 0–10 (6 Stufen). */
export function scaleWord(words: readonly string[], v: number): string {
  return words[Math.min(words.length - 1, Math.round((v / 10) * (words.length - 1)))];
}
