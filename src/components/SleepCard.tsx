import { Moon } from 'lucide-preact';
import { goToBed } from '../data/repo';
import { formatDuration, lastNight, sleepMinutes } from '../domain/sleep';
import { settings } from '../state/app';
import { openSheet } from '../state/sheets';
import { currentDay, sleeps } from '../state/sleep';
import { showToast } from '../state/toast';
import { UNDO_WINDOW_MS } from '../db/softDelete';
import { db } from '../db/db';
import { newId, nowIso } from '../lib/ids';
import { addDays } from '../lib/day';

const hm = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Tagsüber: nur „Ich gehe schlafen“. (Nachts zeigt die Nachtansicht „Ich bin wach“.) */
export function SleepCard() {
  const day = currentDay();
  const last = lastNight(sleeps.value, day);

  async function bed() {
    const undo = await goToBed(new Date(), settings.value.dayStartHour);
    showToast('Gute Nacht. Dein Tag ist abgeschlossen.', { action: { label: 'Rückgängig', run: () => void undo() }, ms: UNDO_WINDOW_MS });
  }
  async function addLastNight() {
    const now = nowIso();
    const id = newId();
    await db.table('sleep').add({ id, date: addDays(day, -1), bedtime: null, wakeTime: null, quality: null, createdAt: now, updatedAt: now });
    openSheet({ type: 'sleep', id });
  }

  let status: string | null = null;
  if (last?.bedtime && last.wakeTime) status = `Letzte Nacht ${formatDuration(sleepMinutes(last.bedtime, last.wakeTime))} · ${hm(last.bedtime)}–${hm(last.wakeTime)}`;
  else if (last?.wakeTime) status = `Wach seit ${hm(last.wakeTime)} · Schlafenszeit ergänzen`;
  else if (last?.bedtime) status = `Ins Bett um ${hm(last.bedtime)} · Aufwachen ergänzen`;

  return (
    <section class="sleep" data-testid="sleep-card">
      {status ? (
        <button class="sleep__status" onClick={() => openSheet({ type: 'sleep', id: last!.id })} data-testid="sleep-status">
          {status}
        </button>
      ) : (
        <button class="sleep__status" onClick={addLastNight} data-testid="sleep-add">
          Letzte Nacht nachtragen
        </button>
      )}
      <button class="round" onClick={bed} data-testid="go-to-bed">
        <Moon size={24} strokeWidth={1.5} />
        <span>Ich gehe schlafen</span>
      </button>
    </section>
  );
}
