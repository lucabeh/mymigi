import { signal } from '@preact/signals';
import type { EpisodeKind } from '../domain/episodes';

export type SheetRequest =
  | { type: 'startEpisode'; kind: EpisodeKind }
  | { type: 'endEpisode'; episodeId: string }
  | { type: 'retro' }
  | { type: 'pain'; episodeId: string | null }
  | { type: 'head'; episodeId: string | null }
  | { type: 'intake'; episodeId: string | null }
  | { type: 'intakeEdit'; id: string }
  | { type: 'episode'; id: string }
  | { type: 'med'; id: string | null }
  | { type: 'sleep'; id: string }
  | { type: 'checkin'; id: string | null }
  | { type: 'symptoms'; episodeId: string | null }
  | { type: 'relief'; episodeId: string | null }
  | { type: 'reliefEdit'; id: string }
  | { type: 'breathing' }
  | { type: 'prophylaxis' }
  | { type: 'catalog'; table: 'symptoms' | 'reliefMeasures' }
  | { type: 'askMigraineMode' }
  | { type: 'exitMigraine'; episodeId: string };

export const sheet = signal<SheetRequest | null>(null);
/** Sheets, zu denen nach dem Schließen zurückgekehrt wird (z. B. Zusammenfassung). */
const backStack: SheetRequest[] = [];

/** `stack: true` = nach dem Schließen zurück zum aktuellen Sheet. */
export function openSheet(r: SheetRequest, opts: { stack?: boolean } = {}) {
  if (opts.stack && sheet.value) backStack.push(sheet.value);
  sheet.value = r;
}
export function closeSheet() {
  sheet.value = backStack.pop() ?? null;
}
export function closeAllSheets() {
  backStack.length = 0;
  sheet.value = null;
}
