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

function applyMode(on: boolean) {
  document.documentElement.dataset.mode = on ? 'migraine' : 'day';
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', on ? APP.themeColorMigraine : APP.themeColorDay);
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
