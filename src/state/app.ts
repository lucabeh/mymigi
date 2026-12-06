import { signal } from '@preact/signals';
import { APP } from '../config/app';
import { db } from '../db/db';
import { DEFAULT_SETTINGS, loadSettings, saveSetting, type Settings } from '../db/settings';

export const settings = signal<Settings>({ ...DEFAULT_SETTINGS });
export const persisted = signal<boolean | null>(null);

export async function initApp() {
  settings.value = await loadSettings(db);
  applyMode(settings.value.migraineMode);
  persisted.value = await requestPersistence();
}

export async function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  // Erst dauerhaft speichern, dann anzeigen – so geht nach einem Neustart nichts verloren.
  await saveSetting(db, key, value);
  settings.value = { ...settings.value, [key]: value };
}

export async function setMigraineMode(on: boolean) {
  await updateSetting('migraineMode', on);
  applyMode(on);
}

export type Mode = 'day' | 'migraine' | 'night';

/** Setzt Farbschema und Statusleisten-Farbe. */
export function applyMode(mode: Mode | boolean) {
  const m: Mode = mode === true ? 'migraine' : mode === false ? 'day' : mode;
  document.documentElement.dataset.mode = m;
  const color = m === 'migraine' ? APP.themeColorMigraine : m === 'night' ? APP.themeColorNight : APP.themeColorDay;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen. */
export async function requestPersistence(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
