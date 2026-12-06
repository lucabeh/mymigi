/** Symptome, Selbsthilfe, Check-in – Datentypen und Vorschlagslisten (alles frei änderbar). */

export interface CatalogItem {
  id: string;
  name: string;
  /** Themengruppe (Farbe und Reihenfolge) */
  group?: string;
  /** Symptom mit Körperstellen (z. B. Kribbeln) */
  withBody?: boolean;
  hidden: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface Group {
  id: string;
  label: string;
}

export const SYMPTOM_GROUPS: Group[] = [
  { id: 'senses', label: 'Sinne' },
  { id: 'stomach', label: 'Magen' },
  { id: 'body', label: 'Körper' },
  { id: 'mind', label: 'Kopf & Stimmung' },
  { id: 'other', label: 'Eigene' },
];

export const RELIEF_GROUPS: Group[] = [
  { id: 'rest', label: 'Ruhe & Rückzug' },
  { id: 'temp', label: 'Kälte & Wärme' },
  { id: 'food', label: 'Essen & Trinken' },
  { id: 'relax', label: 'Entspannung & Körper' },
  { id: 'move', label: 'Luft & Bewegung' },
  { id: 'other', label: 'Eigene' },
];

export const DEFAULT_SYMPTOMS: { name: string; group: string; withBody?: boolean }[] = [
  { name: 'Lichtempfindlich', group: 'senses' },
  { name: 'Lärmempfindlich', group: 'senses' },
  { name: 'Geruchsempfindlich', group: 'senses' },
  { name: 'Aura / Sehstörung', group: 'senses' },
  { name: 'Übelkeit', group: 'stomach' },
  { name: 'Erbrechen', group: 'stomach' },
  { name: 'Heißhunger', group: 'stomach' },
  { name: 'Kribbeln', group: 'body', withBody: true },
  { name: 'Taubheitsgefühl', group: 'body', withBody: true },
  { name: 'Schwindel', group: 'body' },
  { name: 'Nacken verspannt', group: 'body' },
  { name: 'Kälte- / Wärmegefühl', group: 'body' },
  { name: 'Müde / erschöpft', group: 'mind' },
  { name: 'Konzentration schwer', group: 'mind' },
  { name: 'Wortfindung schwer', group: 'mind' },
  { name: 'Häufiges Gähnen', group: 'mind' },
  { name: 'Reizbar / gedrückt', group: 'mind' },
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

export const DEFAULT_RELIEF: { name: string; group: string }[] = [
  { name: 'Dunkler Raum', group: 'rest' },
  { name: 'Hinlegen / Schlafen', group: 'rest' },
  { name: 'Stille', group: 'rest' },
  { name: 'Kühlen', group: 'temp' },
  { name: 'Wärme', group: 'temp' },
  { name: 'Duschen', group: 'temp' },
  { name: 'Baden', group: 'temp' },
  { name: 'Trinken', group: 'food' },
  { name: 'Etwas essen', group: 'food' },
  { name: 'Koffein', group: 'food' },
  { name: 'Atemübung', group: 'relax' },
  { name: 'Entspannung', group: 'relax' },
  { name: 'Massage', group: 'relax' },
  { name: 'Frische Luft', group: 'move' },
];

/** Aus früheren Versionen entfernt bzw. aufgeteilt */
export const REMOVED_RELIEF = ['Akupressur', 'Pfefferminzöl', 'Duschen / Baden'];

/** Vorschläge für „Was genau?“ */
export const RELIEF_DETAIL_HINTS: Record<string, string[]> = {
  Koffein: ['Kaffee', 'Espresso', 'Cola', 'Schwarztee', 'Mate'],
  Kühlen: ['Kühlpack Nacken', 'Kühlpack Stirn', 'Kalter Waschlappen'],
  Wärme: ['Wärmflasche', 'Kirschkernkissen', 'Wärmepflaster'],
  Trinken: ['Wasser', 'Tee', 'Elektrolyte'],
  Massage: ['Nacken', 'Schläfen', 'Schultern'],
  Entspannung: ['Meditation', 'Progressive Muskelentspannung', 'Musik'],
};

/** Gruppe zu einem bekannten Namen (für ältere Einträge). */
export function groupOf(name: string, table: 'symptoms' | 'reliefMeasures'): string {
  const list = table === 'symptoms' ? DEFAULT_SYMPTOMS : DEFAULT_RELIEF;
  return list.find((x) => x.name === name)?.group ?? 'other';
}

/** Nach Gruppen sortiert, für die Anzeige. */
export function grouped(items: CatalogItem[], groups: Group[], table: 'symptoms' | 'reliefMeasures') {
  return groups
    .map((g) => ({ group: g, items: items.filter((i) => (i.group ?? groupOf(i.name, table)) === g.id) }))
    .filter((x) => x.items.length);
}

/** „Hat geholfen?“ in 5 Stufen, später ergänzbar */
export const RELIEF_RATINGS = ['gar nicht', 'kaum', 'etwas', 'gut', 'sehr gut'] as const;

export interface ReliefEntry {
  id: string;
  measureId: string;
  /** „Was genau?“ z. B. Kaffee, Kühlpack Nacken */
  detail?: string;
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
  // Anzeige umgedreht (links = sehr gestresst), gespeichert wird weiter die Stress-Stärke 0–10
  stress: { label: 'Stress', low: 'sehr gestresst', high: 'entspannt', words: ['entspannt', 'ruhig', 'etwas', 'spürbar', 'hoch', 'sehr hoch'] },
} as const;

/** Wort zu einem Wert 0–10 (6 Stufen). */
export function scaleWord(words: readonly string[], v: number): string {
  return words[Math.min(words.length - 1, Math.round((v / 10) * (words.length - 1)))];
}
