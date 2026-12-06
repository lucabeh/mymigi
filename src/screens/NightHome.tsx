import { Sun } from 'lucide-preact';
import { softDelete, undoDelete, UNDO_WINDOW_MS } from '../db/softDelete';
import { db } from '../db/db';
import { wakeUp } from '../data/repo';
import { whenLabel } from '../domain/episodes';
import type { SleepEntry } from '../domain/sleep';
import { addDays } from '../lib/day';
import { setMigraineMode, settings } from '../state/app';
import { showToast } from '../state/toast';

const hm = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Nachtansicht nach „Ich gehe schlafen“: nur aufstehen oder Migräne. */
export function NightHome({ session }: { session: SleepEntry }) {
  async function wake() {
    const undo = await wakeUp(new Date(), settings.value.dayStartHour);
    showToast('Guten Morgen.', { action: { label: 'Rückgängig', run: () => void undo() }, ms: UNDO_WINDOW_MS });
  }
  async function notYet() {
    await softDelete(db, 'sleep', session.id);
    showToast('Okay, noch nicht schlafen.', {
      action: { label: 'Rückgängig', run: () => void undoDelete(db, 'sleep', session.id) },
      ms: UNDO_WINDOW_MS,
    });
  }
  return (
    <div class="page page--night" data-testid="night-home">
      <div class="moon" aria-hidden="true" />
      <header class="page-header">
        <p class="kicker">{whenLabel(addDays(session.date, 1), 'nachtDavor')}</p>
        <h1>Gute Nacht.</h1>
        <p class="lede">Im Bett seit {hm(session.bedtime!)}. Dein Tag ist abgeschlossen.</p>
      </header>

      <div class="night-actions">
        <button class="round round--big" onClick={wake} data-testid="wake-up">
          <Sun size={30} strokeWidth={1.4} />
          <span>Ich bin wach</span>
        </button>
        <button class="night-migraine" onClick={() => setMigraineMode(true)} data-testid="night-migraine">
          Ich habe Migräne
        </button>
      </div>

      <button class="soft-btn" onClick={notYet} data-testid="not-yet">
        Doch noch nicht schlafen
      </button>
    </div>
  );
}
