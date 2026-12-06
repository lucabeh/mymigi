import { currentDay } from '../state/sleep';
import { Check, Crosshair, Gauge, HandHeart, Pill, Waves } from 'lucide-preact';
import { useJournal } from '../data/today';
import { activeEpisode, episodeDayNumber, intensityLabel, KIND_LABEL } from '../domain/episodes';
import { setMigraineMode } from '../state/app';
import { openSheet } from '../state/sheets';
import { showToast } from '../state/toast';

/** Reduzierte Ansicht derselben Episode: nur sechs Aktionen, große Flächen, keine Animationen. */
export function MigraineHome() {
  const j = useJournal();
  const today = currentDay();
  const active = activeEpisode(j.episodes);
  const pains = active ? j.pains.filter((p) => p.episodeId === active.id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)) : [];
  const meds = active ? j.intakes.filter((i) => i.episodeId === active.id) : [];

  function summary() {
    if (!active) return showToast('Alles ist gespeichert. Es läuft gerade keine Episode.');
    const syms = j.symptoms.filter((x) => x.episodeId === active.id).length;
    const rel = j.relief.filter((x) => x.episodeId === active.id).length;
    const parts = [
      pains[0] ? `Schmerz ${pains[0].intensity}` : null,
      meds.length ? `${meds.length} Medikament${meds.length > 1 ? 'e' : ''}` : null,
      syms ? `${syms} Symptom${syms > 1 ? 'e' : ''}` : null,
      rel ? `${rel}× Selbsthilfe` : null,
    ].filter(Boolean);
    showToast(`Alles ist gespeichert${parts.length ? ': ' + parts.join(', ') : ''}. Details kannst du später ergänzen.`, { ms: 5000 });
  }

  return (
    <div class="page page--migraine">
      <header class="page-header">
        <p class="kicker">Migräne-Modus</p>
        <h1>Langsam. Nur das Nötigste.</h1>
        {active && (
          <p class="lede" data-testid="m-status">
            {KIND_LABEL[active.kind]}, Tag {episodeDayNumber(active, today)}
            {pains[0] ? ` · zuletzt ${pains[0].intensity} (${intensityLabel(pains[0].intensity)})` : ''}
          </p>
        )}
      </header>

      <div class="m-grid">
        <button class="m-tile" onClick={() => openSheet({ type: 'pain', episodeId: active?.id ?? null })} data-testid="m-pain">
          <Gauge size={34} strokeWidth={1.4} />
          <span class="m-tile__label">Schmerz</span>
        </button>
        <button class="m-tile" onClick={() => openSheet({ type: 'symptoms', episodeId: active?.id ?? null })} data-testid="m-symptoms">
          <Waves size={34} strokeWidth={1.4} />
          <span class="m-tile__label">Symptome</span>
        </button>
        <button class="m-tile" onClick={() => openSheet({ type: 'head', episodeId: active?.id ?? null })} data-testid="m-head">
          <Crosshair size={34} strokeWidth={1.4} />
          <span class="m-tile__label">Kopfkarte</span>
        </button>
        <button class="m-tile" onClick={() => openSheet({ type: 'intake', episodeId: active?.id ?? null })} data-testid="m-meds">
          <Pill size={34} strokeWidth={1.4} />
          <span class="m-tile__label">Medikamente</span>
        </button>
        <button class="m-tile" onClick={() => openSheet({ type: 'relief', episodeId: active?.id ?? null })} data-testid="m-relief">
          <HandHeart size={34} strokeWidth={1.4} />
          <span class="m-tile__label">Selbsthilfe</span>
        </button>
        <button class="m-tile" onClick={summary} data-testid="m-save">
          <Check size={34} strokeWidth={1.4} />
          <span class="m-tile__label">Speichern</span>
        </button>
      </div>
      <p class="m-note">Jeder Eintrag ist sofort gespeichert. Alles Weitere kannst du später in Ruhe ergänzen.</p>

      <button
        class="m-exit"
        onClick={() => (active ? openSheet({ type: 'exitMigraine', episodeId: active.id }) : setMigraineMode(false))}
        data-testid="migraine-off"
      >
        Migräne-Modus beenden
      </button>
    </div>
  );
}
