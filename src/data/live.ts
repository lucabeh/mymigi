import { liveQuery } from 'dexie';
import { useEffect, useState } from 'preact/hooks';

/** Liest Daten aus der Datenbank und aktualisiert automatisch bei Änderungen. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[], initial: T): T {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
  }, deps);
  return value;
}
