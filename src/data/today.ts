import { useLive } from './live';
import { allEpisodes, allIntakes, allPains, listMedications } from './repo';
import { db } from '../db/db';
import type { Episode, PainEntry } from '../domain/episodes';
import type { MedIntake, Medication } from '../domain/meds';

export interface Journal {
  episodes: Episode[];
  pains: PainEntry[];
  intakes: MedIntake[];
  meds: Medication[];
  loaded: boolean;
}

const EMPTY: Journal = { episodes: [], pains: [], intakes: [], meds: [], loaded: false };

/** Alle Tagebuchdaten (live). Für eine persönliche App klein genug, um sie komplett zu laden. */
export function useJournal(): Journal {
  return useLive(
    async () => ({
      episodes: await allEpisodes(),
      pains: await allPains(),
      intakes: await allIntakes(),
      meds: await listMedications(db, true),
      loaded: true,
    }),
    [],
    EMPTY,
  );
}
