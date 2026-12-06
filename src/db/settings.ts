import type { ProphylaxisPlan } from '../domain/prophylaxis';
import type { AppDB } from './db';

export interface Settings {
  /** Stunde, ab der ein neuer Tag beginnt (Standard 4:00). */
  dayStartHour: number;
  /** Migräne-Modus aktiv (bleibt bis zum Beenden aktiv). */
  migraineMode: boolean;
  /** Affirmation auf der Startseite */
  affirmationsOn: boolean;
  /** Eigene Sätze */
  ownAffirmations: string[];
  /** Nur eigene Sätze zeigen */
  onlyOwnAffirmations: boolean;
  /** Prophylaxe-Plan (nur lokal, von ihr eingetragen) */
  prophylaxis: ProphylaxisPlan | null;
  /** App-Sperre (gerätegebunden, wird nie mit gesichert) */
  lock: LockSettings | null;
}

export interface LockSettings {
  credentialId: string;
  recoveryHash: string;
  /** nach so vielen Minuten im Hintergrund erneut sperren (0 = sofort) */
  afterMinutes: number;
}

export const DEFAULT_SETTINGS: Settings = {
  dayStartHour: 4,
  migraineMode: false,
  affirmationsOn: true,
  ownAffirmations: [],
  onlyOwnAffirmations: false,
  prophylaxis: null,
  lock: null,
};

/** Einstellungen, die an dieses Gerät gebunden sind und nie exportiert/importiert werden. */
export const DEVICE_ONLY_SETTINGS = ['lock'];

export async function loadSettings(db: AppDB): Promise<Settings> {
  const rows = await db.settings.toArray();
  const s: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in s) (s as unknown as Record<string, unknown>)[r.key] = r.value;
  }
  return s;
}

export async function saveSetting<K extends keyof Settings>(db: AppDB, key: K, value: Settings[K]) {
  await db.settings.put({ key, value });
}
