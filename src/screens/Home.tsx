import { ChevronRight, Pill, Plus } from 'lucide-preact';
import { useJournal } from '../data/today';
import { activeEpisode, episodeDayNumber, intensityBand, isLongRunning, KIND_LABEL, whenLabel } from '../domain/episodes';
import { countMedDays, EFFECT_LABELS, overuseHint } from '../domain/meds';
import { formatLongDate, greeting, logicalDate } from '../lib/day';
import { persisted, setMigraineMode, settings } from '../state/app';
import { go } from '../state/route';
import { openSheet } from '../state/sheets';

export function Home() {
  const now = new Date();
  const today = logicalDate(now, settings.value.dayStartHour);
  const j = useJournal();
  const active = activeEpisode(j.episodes);
  const medName = (id: string) => j.meds.find((m) => m.id === id)?.name ?? 'Medikament';
  const todayIntakes = j.intakes.filter((i) => i.date === today && (!active || i.episodeId !== active.id)).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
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
        <p class="lede">Wie geht es dir heute?</p>
      </header>

      {active && (
        <section class="card episode-card" data-testid="active-episode">
          <p class="kicker">
            {KIND_LABEL[active.kind]} · Tag {episodeDayNumber(active, today)}
          </p>
          <h2 class="card__title">Seit {whenLabel(active.startDate, active.startPart)}</h2>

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
        <section class="card">
          <div class="action-grid">
            <button class="tile" onClick={() => openSheet({ type: 'startEpisode', kind: 'migraine' })} data-testid="start-migraine">
              Ich habe Migräne
            </button>
            <button class="tile" onClick={() => openSheet({ type: 'startEpisode', kind: 'headache' })} data-testid="start-headache">
              Ich habe Kopfschmerzen
            </button>
          </div>
          <button class="link" onClick={() => openSheet({ type: 'retro' })} data-testid="retro">
            Heute oder früher Migräne gehabt? Nachtragen
          </button>
        </section>
      )}

      <section class="card">
        <div class="sub__head">
          <h2 class="card__title">Heute</h2>
          <button class="btn btn--small btn--ghost" onClick={() => openSheet({ type: 'intake', episodeId: active?.id ?? null })} data-testid="today-intake">
            <Plus size={16} strokeWidth={1.7} /> Medikament
          </button>
        </div>
        {todayIntakes.length === 0 ? (
          <p class="muted small">{active ? 'Sonst heute keine Medikamente.' : 'Heute noch keine Medikamente eingetragen.'}</p>
        ) : (
          <ul class="rows">
            {todayIntakes.map((i) => (
              <li key={i.id}>
                <button class="rows__btn" onClick={() => openSheet({ type: 'intakeEdit', id: i.id })}>
                  <span class="rows__main">
                    {medName(i.medicationId)}
                    {i.dose ? ` · ${i.dose}` : ''}
                  </span>
                  <span class="muted small">
                    {i.time ?? ''} {i.effect === null ? '· Wirkung ergänzen' : `· ${EFFECT_LABELS[i.effect]}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p class="muted small">Check-in und Schlaf kommen im nächsten Schritt.</p>
      </section>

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
