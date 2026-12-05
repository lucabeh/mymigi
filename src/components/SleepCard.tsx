import { Moon, Sun } from 'lucide-preact';
import { goToBed, wakeUp } from '../data/repo';
import { formatDuration, lastNight, openSession, sleepMinutes } from '../domain/sleep';
import { settings } from '../state/app';
import { openSheet } from '../state/sheets';
import { currentDay, sleeps } from '../state/sleep';
import { showToast } from '../state/toast';
import { UNDO_WINDOW_MS } from '../db/softDelete';

const hm = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** „Ich gehe schlafen“ / „Ich bin wach“ – schließt den Tag ab bzw. beginnt ihn. */
export function SleepCard() {
  const now = new Date();
  const open = openSession(sleeps.value, now);
  const last = lastNight(sleeps.value, currentDay(now));

  async function bed() {
    const undo = await goToBed(new Date(), settings.value.dayStartHour);
    showToast('Gute Nacht. Dein Tag ist abgeschlossen.', { action: { label: 'Rückgängig', run: () => void undo() }, ms: UNDO_WINDOW_MS });
  }
  async function wake() {
    const undo = await wakeUp(new Date(), settings.value.dayStartHour);
    showToast('Guten Morgen.', { action: { label: 'Rückgängig', run: () => void undo() }, ms: UNDO_WINDOW_MS });
  }

  let status: string;
  if (open) status = `Im Bett seit ${hm(open.bedtime!)}`;
  else if (last?.bedtime && last.wakeTime) status = `Letzte Nacht ${formatDuration(sleepMinutes(last.bedtime, last.wakeTime))} · ${hm(last.bedtime)}–${hm(last.wakeTime)}`;
  else if (last?.wakeTime) status = `Wach seit ${hm(last.wakeTime)} · Schlafenszeit fehlt`;
  else if (last?.bedtime) status = `Ins Bett um ${hm(last.bedtime)} · Aufwachen fehlt`;
  else status = 'Schlaf';

  const editable = open ?? last;
  return (
    <section class="sleep" data-testid="sleep-card">
      <button
        class="sleep__status"
        disabled={!editable}
        onClick={() => editable && openSheet({ type: 'sleep', id: editable.id })}
        data-testid="sleep-status"
      >
        {status}
      </button>
      <div class="sleep__btns">
        <button class={'round' + (open ? ' is-quiet' : '')} onClick={bed} data-testid="go-to-bed" aria-label="Ich gehe schlafen">
          <Moon size={24} strokeWidth={1.5} />
          <span>Ich gehe schlafen</span>
        </button>
        <button class={'round' + (open ? '' : ' is-quiet')} onClick={wake} data-testid="wake-up" aria-label="Ich bin wach">
          <Sun size={24} strokeWidth={1.5} />
          <span>Ich bin wach</span>
        </button>
      </div>
    </section>
  );
}
