import { useLive } from './live';
import { allCheckins, allEpisodes, allIntakes, allPains, allReliefEntries, allSymptomEntries, listCatalog, listMedications } from './repo';
import type { CatalogItem, Checkin, ReliefEntry, SymptomEntry } from '../domain/tracking';
import { db } from '../db/db';
import type { Episode, PainEntry } from '../domain/episodes';
import type { MedIntake, Medication } from '../domain/meds';

export interface Journal {
  episodes: Episode[];
  pains: PainEntry[];
  intakes: MedIntake[];
  meds: Medication[];
  symptoms: SymptomEntry[];
  symptomCatalog: CatalogItem[];
  relief: ReliefEntry[];
  reliefCatalog: CatalogItem[];
  checkins: Checkin[];
  loaded: boolean;
}

const EMPTY: Journal = {
  episodes: [], pains: [], intakes: [], meds: [], symptoms: [], symptomCatalog: [], relief: [], reliefCatalog: [], checkins: [], loaded: false,
};

/** Alle Tagebuchdaten (live). Für eine persönliche App klein genug, um sie komplett zu laden. */
export function useJournal(): Journal {
  return useLive(
    async () => ({
      episodes: await allEpisodes(),
      pains: await allPains(),
      intakes: await allIntakes(),
      meds: await listMedications(db, true),
      symptoms: await allSymptomEntries(),
      symptomCatalog: await listCatalog('symptoms', true),
      relief: await allReliefEntries(),
      reliefCatalog: await listCatalog('reliefMeasures', true),
      checkins: await allCheckins(),
      loaded: true,
    }),
    [],
    EMPTY,
  );
}
