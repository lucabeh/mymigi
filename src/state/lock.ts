import { signal } from '@preact/signals';
import { settings } from './app';

/** Ist die App gerade gesperrt? */
export const locked = signal(false);
let hiddenAt: number | null = null;

export function initLock() {
  if (settings.value.lock) locked.value = true;
  document.addEventListener('visibilitychange', () => {
    const lock = settings.value.lock;
    if (!lock) return;
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt !== null && Date.now() - hiddenAt >= lock.afterMinutes * 60_000) locked.value = true;
  });
}
