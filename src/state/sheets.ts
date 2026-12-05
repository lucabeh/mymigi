import { signal } from '@preact/signals';
import type { EpisodeKind } from '../domain/episodes';

export type SheetRequest =
  | { type: 'startEpisode'; kind: EpisodeKind }
  | { type: 'endEpisode'; episodeId: string }
  | { type: 'retro' }
  | { type: 'pain'; episodeId: string | null }
  | { type: 'intake'; episodeId: string | null }
  | { type: 'intakeEdit'; id: string }
  | { type: 'episode'; id: string }
  | { type: 'med'; id: string | null }
  | { type: 'askMigraineMode' }
  | { type: 'exitMigraine'; episodeId: string };

export const sheet = signal<SheetRequest | null>(null);
export const openSheet = (r: SheetRequest) => (sheet.value = r);
export const closeSheet = () => (sheet.value = null);
