import { currentDay } from '../state/sleep';
import { SleepCard } from '../components/SleepCard';
import { Affirmation } from '../components/Affirmation';
import { ChevronRight, HandHeart, HeartPulse, Pill, Waves } from 'lucide-preact';
import { ProphylaxisCard } from '../components/ProphylaxisCard';
import { doseState, rxState } from '../domain/prophylaxis';
import { RELIEF_RATINGS, SYMPTOM_LEVELS, bodyLabel } from '../domain/tracking';
import { softDelete, undoDelete, UNDO_WINDOW_MS } from '../db/softDelete';
import { db } from '../db/db';
import { showToast } from '../state/toast';
import { useJournal } from '../data/today';
import { activeEpisode, episodeDayNumber, intensityBand, isLongRunning, KIND_LABEL, whenLabel } from '../domain/episodes';
import { countMedDays, EFFECT_LABELS, overuseHint } from '../domain/meds';
import { locationSummary } from '../domain/head';
import { formatLongDate, greeting } from '../lib/day';
import { persisted, setMigraineMode, settings } from '../state/app';
import { go } from '../state/route';
import { openSheet } from '../state/sheets';

export function Home() {
  const now = new Date();
  const today = currentDay(now);
  const j = useJournal();
  const active = activeEpisode(j.episodes);
  const medName = (id: string) => j.meds.find((m) => m.id === id)?.name ?? 'Medikament';
  const byTime = <T extends { createdAt: string }>(a: T, b: T) => (a.createdAt < b.createdAt ? -1 : 1);
  const todayAllIntakes = j.intakes.filter((i) => i.date === today).sort(byTime);
  // Einnahmen der laufenden Episode stehen schon in deren Karte
  const todayIntakes = todayAllIntakes.filter((i) => !active || i.episodeId !== active.id);
  const todaySymptoms = j.symptoms.filter((x) => x.date === today).sort(byTime);
  const todayRelief = j.relief.filter((x) => x.date === today).sort(byTime);
  const lastCheckin = j.checkins.filter((c) => c.date === today).sort(byTime).at(-1);
  const plan = settings.value.prophylaxis;
  // Wenn etwas fällig ist, steht die Prophylaxe-Karte oben
  const proAlert = !!plan && (rxState(plan, today).kind === 'overdue' || doseState(plan, today).kind !== 'upcoming');
  const symName = (id: string) => j.symptomCatalog.find((c) => c.id === id)?.name ?? 'Symptom';
  const reliefName = (id: string) => j.reliefCatalog.find((c) => c.id === id)?.name ?? 'Maßnahme';
  const monthStart = today.slice(0, 8) + '01';
  const hint = overuseHint(countMedDays(j.intakes, j.meds, monthStart, today));
  // Verlauf der laufenden Episode (die letzten fünf Werte)
  const course = active
    ? j.pains.filter((p) => p.episodeId === active.id).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).slice(-5)
    : [];
  const epIntakes = active ? j.intakes.filter((i) => i.episodeId === active.id) : [];

  return (
    <div class="page">
      <header class="page-header">
        <p class="kicker">{formatLongDate(today)}</p>
        <h1>{greeting(now)}.</h1>
      </header>

      <Affirmation />

      <SleepCard />

      {active && (
        <section class="card episode-card" data-testid="active-episode">
          <p class="kicker">
            {KIND_LABEL[active.kind]} · Tag {episodeDayNumber(active, today)}
          </p>
          <h2 class="card__title">Seit {whenLabel(active.startDate, active.startPart)}</h2>
          {active.locations?.length ? <p class="location-line">{locationSummary(active.locations)}</p> : null}

          <div class="course-inline">
            {course.length === 0 ? (
              <span class="muted small">Noch kein Schmerz-Wert.</span>
            ) : (
              course.map((p, k) => (
                <span key={p.id} class="course-inline__step">
                  {k > 0 && <span class="muted">→</span>}
                  <span class={`dot band-${intensityBand(p.intensity)}`} />
                  {p.intensity}
                </span>
              ))
            )}
            <button class="link small" onClick={() => openSheet({ type: 'pain', episodeId: active.id })} data-testid="add-pain">
              Wie stark jetzt?
            </button>
          </div>

          {epIntakes.length > 0 && (
            <ul class="rows">
              {epIntakes.map((i) => (
                <li key={i.id}>
                  <button class="rows__btn" onClick={() => openSheet({ type: 'intakeEdit', id: i.id })}>
                    <span class="rows__main">
                      {medName(i.medicationId)}
                      {i.time ? <span class="muted small"> · {i.time}</span> : null}
                    </span>
                    <span class="muted small">{i.effect === null ? 'Wirkung ergänzen' : EFFECT_LABELS[i.effect]}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {isLongRunning(active, today) && (
            <p class="notice-inline">
              Läuft die Episode noch? Wenn eine Migräne länger als 72 Stunden anhält, ist ärztlicher Rat sinnvoll.
            </p>
          )}
          <div class="action-row">
            <button class="pill" onClick={() => openSheet({ type: 'intake', episodeId: active.id })} data-testid="add-intake">
              <Pill size={18} strokeWidth={1.6} /> Medikament
            </button>
            <button class="pill" onClick={() => openSheet({ type: 'episode', id: active.id })} data-testid="episode-summary">
              Zusammenfassung <ChevronRight size={16} strokeWidth={1.6} />
            </button>
          </div>
          <button class="btn btn--wide" onClick={() => openSheet({ type: 'endEpisode', episodeId: active.id })} data-testid="end-episode">
            {KIND_LABEL[active.kind]} ist vorbei
          </button>
        </section>
      )}

      {proAlert && <ProphylaxisCard />}

      <section class="hero-card">
        <div class="hero-card__glow" aria-hidden="true" />
        <p class="hero-card__label">Wenn es gerade schwer ist</p>
        <button class="orb" onClick={() => setMigraineMode(true)} data-testid="migraine-on">
          <span class="orb__title">Migräne-Modus</span>
          <span class="orb__sub">ruhige, dunkle Ansicht</span>
        </button>
        <p class="hero-card__hint">Bleibt aktiv, bis du ihn beendest.</p>
      </section>

      {!active && (
        <section class="start-row">
          <button class="tile tile--wide" onClick={() => openSheet({ type: 'startEpisode', kind: 'migraine' })} data-testid="start-migraine">
            Ich habe Migräne
            <small>ohne dunkle Ansicht eintragen</small>
          </button>
        </section>
      )}

      <section class="card today" data-testid="today">
        <h2 class="card__title">Heute</h2>
        <div class="today-grid">
          <button class="today-tile" onClick={() => openSheet({ type: 'checkin', id: lastCheckin?.id ?? null })} data-testid="tile-checkin">
            <HeartPulse size={20} strokeWidth={1.5} />
            <span class="today-tile__name">Check-in</span>
            <span class="today-tile__state">
              {lastCheckin
                ? [
                    lastCheckin.mood !== null ? `Befinden ${lastCheckin.mood}` : null,
                    lastCheckin.energy !== null ? `Energie ${lastCheckin.energy}` : null,
                    lastCheckin.stress !== null ? `Stress ${lastCheckin.stress}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'eingetragen'
                : 'Wie geht es dir?'}
            </span>
          </button>
          <button class="today-tile" onClick={() => openSheet({ type: 'symptoms', episodeId: active?.id ?? null })} data-testid="tile-symptoms">
            <Waves size={20} strokeWidth={1.5} />
            <span class="today-tile__name">Symptome</span>
            <span class="today-tile__state">{todaySymptoms.length ? todaySymptoms.map((x) => symName(x.symptomId)).join(', ') : 'keine eingetragen'}</span>
          </button>
          <button class="today-tile" onClick={() => openSheet({ type: 'intake', episodeId: active?.id ?? null })} data-testid="today-intake">
            <Pill size={20} strokeWidth={1.5} />
            <span class="today-tile__name">Medikament</span>
            <span class="today-tile__state">{todayAllIntakes.length ? todayAllIntakes.map((i) => medName(i.medicationId)).join(', ') : 'keins eingetragen'}</span>
          </button>
          <button class="today-tile" onClick={() => openSheet({ type: 'relief', episodeId: active?.id ?? null })} data-testid="tile-relief">
            <HandHeart size={20} strokeWidth={1.5} />
            <span class="today-tile__name">Selbsthilfe</span>
            <span class="today-tile__state">{todayRelief.length ? todayRelief.map((r) => reliefName(r.measureId)).join(', ') : 'nichts eingetragen'}</span>
          </button>
        </div>

        {(todayIntakes.length > 0 || todayRelief.length > 0 || todaySymptoms.length > 0) && (
          <ul class="rows">
            {todayIntakes.map((i) => (
              <li key={i.id}>
                <button class="rows__btn" onClick={() => openSheet({ type: 'intakeEdit', id: i.id })}>
                  <span class="rows__main">
                    {medName(i.medicationId)}
                    {i.time ? <span class="muted small"> · {i.time}</span> : null}
                  </span>
                  <span class="muted small">{i.effect === null ? 'Wirkung ergänzen' : EFFECT_LABELS[i.effect]}</span>
                </button>
              </li>
            ))}
            {todayRelief.map((r) => (
              <li key={r.id}>
                <button class="rows__btn" onClick={() => openSheet({ type: 'reliefEdit', id: r.id })}>
                  <span class="rows__main">
                    {reliefName(r.measureId)}
                    {r.detail ? ` · ${r.detail}` : ''}
                    {r.time ? <span class="muted small"> · {r.time}</span> : null}
                  </span>
                  <span class="muted small">{r.rating === null ? 'Geholfen?' : RELIEF_RATINGS[r.rating]}</span>
                </button>
              </li>
            ))}
            {todaySymptoms.map((x) => (
              <li key={x.id}>
                <span class="rows__main">
                  {symName(x.symptomId)}
                  {x.level ? <span class="muted small"> · {SYMPTOM_LEVELS[x.level - 1]}</span> : null}
                  {x.bodyRegions.length ? <span class="muted small"> · {x.bodyRegions.map(bodyLabel).join(', ')}</span> : null}
                </span>
                <button
                  class="icon-btn small"
                  aria-label={`${symName(x.symptomId)} löschen`}
                  onClick={async () => {
                    await softDelete(db, 'symptomEntries', x.id);
                    showToast('Symptom gelöscht.', { action: { label: 'Rückgängig', run: () => void undoDelete(db, 'symptomEntries', x.id) }, ms: UNDO_WINDOW_MS });
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!proAlert && <ProphylaxisCard />}

      {hint.level !== 'none' && (
        <section class={'card card--hint' + (hint.level === 'reached' ? ' is-reached' : '')} data-testid="overuse-hint">
          <h2 class="card__title">Zur Orientierung</h2>
          <p class="small">{hint.text}</p>
        </section>
      )}

      {persisted.value === false && (
        <button class="notice" onClick={() => go('einstellungen')}>
          Der Browser hat dauerhaften Speicher noch nicht bestätigt. Sichere deine Daten ab und zu – mehr in den
          Einstellungen.
        </button>
      )}
    </div>
  );
}
