import { Check, Gauge, HandHeart, Pill, Crosshair, Waves } from 'lucide-preact';
import { setMigraineMode } from '../state/app';
import { showToast } from '../state/toast';

const ACTIONS = [
  { label: 'Schmerz', Icon: Gauge },
  { label: 'Symptome', Icon: Waves },
  { label: 'Kopfkarte', Icon: Crosshair },
  { label: 'Medikamente', Icon: Pill },
  { label: 'Selbsthilfe', Icon: HandHeart },
  { label: 'Speichern', Icon: Check },
];

/** Reduzierte Ansicht: nur sechs Aktionen, große Flächen, keine Animationen. */
export function MigraineHome() {
  return (
    <div class="page page--migraine">
      <header class="page-header">
        <p class="kicker">Migräne-Modus</p>
        <h1>Langsam. Nur das Nötigste.</h1>
      </header>

      <div class="m-grid">
        {ACTIONS.map(({ label, Icon }) => (
          <button
            key={label}
            class="m-tile"
            aria-describedby="m-note"
            onClick={() => showToast(`„${label}“ wird im nächsten Ausbauschritt eingebaut.`)}
          >
            <Icon size={34} strokeWidth={1.4} />
            <span class="m-tile__label">{label}</span>
            <span class="m-tile__tag">folgt</span>
          </button>
        ))}
      </div>
      <p id="m-note" class="m-note">
        Die Eintragungen in dieser Ansicht folgen im nächsten Schritt. Die Ansicht selbst ist fertig und bleibt aktiv, bis
        du sie beendest.
      </p>

      <button class="m-exit" onClick={() => setMigraineMode(false)} data-testid="migraine-off">
        Migräne-Modus beenden
      </button>
    </div>
  );
}
