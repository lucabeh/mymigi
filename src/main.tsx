import { render } from 'preact';
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/dm-sans/index.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import { App } from './app';
import { initApp } from './state/app';
import { initPwa } from './state/pwa';
import { initSleep } from './state/sleep';
import { initLock } from './state/lock';
import { db } from './db/db';
import { pruneSnapshots } from './db/snapshots';
import { purgeDeleted } from './db/softDelete';
import { ENTRY_TABLES, CATALOG_TABLES } from './db/schema';

async function start() {
  const root = document.getElementById('app')!;
  try {
    await initApp();
    initSleep();
    initLock(); // Sperre vor dem ersten Anzeigen der Daten, bevor gerendert wird (kein Aufblitzen des falschen Modus)
  } catch (err) {
    console.error(err);
    root.innerHTML =
      '<div class="fatal"><h1>Die Daten konnten nicht geöffnet werden.</h1><p>Bitte die App einmal schließen und neu öffnen. Deine Daten werden dabei nicht gelöscht.</p></div>';
    return;
  }
  render(<App />, root);
  initPwa();
  // Aufräumen im Hintergrund
  void pruneSnapshots(db).catch(() => {});
  void purgeDeleted(db, [...ENTRY_TABLES, ...CATALOG_TABLES]).catch(() => {});
}

void start();
