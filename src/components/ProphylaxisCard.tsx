import { CalendarPlus, Syringe } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { logProphylaxis } from '../data/repo';
import { doseState, googleCalendarUrl, icsEvent, markDone, markReceived, rxDueDate, rxState, type ProphylaxisPlan } from '../domain/prophylaxis';
import { addDays, formatLongDate } from '../lib/day';
import { downloadBlob } from '../lib/download';
import { settings, updateSetting } from '../state/app';
import { openSheet } from '../state/sheets';
import { currentDay } from '../state/sleep';
import { showToast } from '../state/toast';
import { UNDO_WINDOW_MS } from '../db/softDelete';

const short = (iso: string) => formatLongDate(iso).replace(/^(\w+), /, (_, d: string) => d.slice(0, 2) + ', ');

/** Prophylaxe-Termin und Rezept – mit klarem Hinweis, wenn etwas fällig ist. */
export function ProphylaxisCard() {
  const plan = settings.value.prophylaxis;
  const [cal, setCal] = useState(false);
  if (!plan) {
    return (
      <button class="card card--setup" onClick={() => openSheet({ type: 'prophylaxis' })} data-testid="pro-setup">
        <Syringe size={20} strokeWidth={1.5} />
        <span>
          <strong>Prophylaxe & Rezept einrichten</strong>
          <small class="muted">Termine, Vorrat und Rezept-Erinnerung</small>
        </span>
      </button>
    );
  }
  const today = currentDay();
  const dose = doseState(plan, today);
  const rx = rxState(plan, today);
  const save = async (next: ProphylaxisPlan, text: string) => {
    const before = plan;
    await updateSetting('prophylaxis', next);
    showToast(text, { action: { label: 'Rückgängig', run: () => void updateSetting('prophylaxis', before) }, ms: UNDO_WINDOW_MS });
  };

  return (
    <section class={'card pro-card' + (rx.kind === 'overdue' ? ' is-alert' : '')} data-testid="pro-card">
      <div class="sub__head">
        <h2 class="card__title">
          <Syringe size={18} strokeWidth={1.5} /> {plan.name}
        </h2>
        <button class="btn btn--small btn--ghost" onClick={() => openSheet({ type: 'prophylaxis' })}>
          Ändern
        </button>
      </div>

      <p data-testid="pro-next">
        {dose.kind === 'today' ? (
          <strong>Heute ist der Termin.</strong>
        ) : dose.kind === 'overdue' ? (
          <strong>Termin war am {short(plan.nextDate)} – noch nicht eingetragen.</strong>
        ) : (
          <>
            Nächster Termin <strong>{short(plan.nextDate)}</strong> · in {dose.days} {dose.days === 1 ? 'Tag' : 'Tagen'}
          </>
        )}
        <small class="muted"> · zu Hause: {plan.atHome}</small>
      </p>
      {dose.kind !== 'upcoming' && (
        <button class="btn" onClick={() => logProphylaxis(today, plan.name).then(() => save(markDone(plan, today), 'Eingetragen. Nächster Termin: ' + short(addDays(today, plan.intervalDays))))} data-testid="pro-done">
          Hat stattgefunden
        </button>
      )}

      <div class={'rx rx--' + rx.kind} data-testid="pro-rx">
        {rx.kind === 'overdue' ? (
          <p>
            <strong>Rezept besorgen</strong> – seit {short(rx.since)} fällig
            {plan.rxStatus === 'ordered' ? ' · ist bestellt' : ''}.
          </p>
        ) : rx.kind === 'soon' ? (
          <p>
            Rezept bis <strong>{short(rx.due)}</strong> besorgen{plan.rxStatus === 'ordered' ? ' · ist bestellt' : ''}.
          </p>
        ) : (
          <p class="muted small">Nächstes Rezept bis {short(rxDueDate(plan))}.</p>
        )}
        {rx.kind !== 'ok' && (
          <>
            {plan.rxPlannedFor && <p class="small">Geplant: {short(plan.rxPlannedFor)}</p>}
            <div class="action-row">
              {plan.rxStatus !== 'ordered' && (
                <button class="pill" onClick={() => save({ ...plan, rxStatus: 'ordered' }, 'Als bestellt markiert.')} data-testid="rx-ordered">
                  Bestellt
                </button>
              )}
              <button class="pill" onClick={() => save(markReceived(plan), `Erhalten – zu Hause jetzt ${plan.atHome + plan.perPrescription}.`)} data-testid="rx-received">
                Erhalten
              </button>
              <label class="pill pill--date">
                <span>Erledige ich am</span>
                <input
                  type="date"
                  value={plan.rxPlannedFor ?? ''}
                  onChange={(e) => updateSetting('prophylaxis', { ...plan, rxPlannedFor: (e.currentTarget as HTMLInputElement).value || null })}
                  data-testid="rx-planned"
                />
              </label>
            </div>
          </>
        )}
      </div>

      <button class="link small" onClick={() => setCal(!cal)}>
        <CalendarPlus size={15} strokeWidth={1.6} /> In den Kalender eintragen
      </button>
      {cal && (
        <div class="cal-links">
          <a class="pill" href={googleCalendarUrl(`${plan.name} (${plan.form})`, plan.nextDate)} target="_blank" rel="noopener">
            Termin {short(plan.nextDate)} · Google Kalender
          </a>
          <a class="pill" href={googleCalendarUrl(`Rezept besorgen: ${plan.name}`, rx.kind === 'overdue' ? today : rxDueDate(plan))} target="_blank" rel="noopener">
            Rezept · Google Kalender
          </a>
          <button
            class="pill"
            onClick={() => downloadBlob(icsEvent(`${plan.name} (${plan.form})`, plan.nextDate, `pro-${plan.nextDate}@local`), 'termin.ics', 'text/calendar')}
          >
            Termin als Datei (.ics)
          </button>
          <p class="muted small">Der Kalender erinnert dich auch, wenn die App geschlossen ist.</p>
        </div>
      )}
    </section>
  );
}
