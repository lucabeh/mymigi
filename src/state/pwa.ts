import { signal } from '@preact/signals';
import { registerSW } from 'virtual:pwa-register';

export const updateAvailable = signal(false);
export const offlineReady = signal(false);
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;

export function initPwa() {
  if (!('serviceWorker' in navigator)) return;
  updateSW = registerSW({
    onNeedRefresh() {
      updateAvailable.value = true; // nur Hinweis – nie automatisch neu laden
    },
    onOfflineReady() {
      offlineReady.value = true;
    },
    onRegisteredSW(_url, reg) {
      if (reg?.active) offlineReady.value = true;
      // Einmal pro Stunde nach Updates schauen, solange die App offen ist.
      if (reg) setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    },
  });
}

export function applyUpdate() {
  void updateSW?.(true);
}
