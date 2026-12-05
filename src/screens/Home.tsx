import { formatLongDate, greeting, logicalDate } from '../lib/day';
import { persisted, setMigraineMode, settings } from '../state/app';
import { go } from '../state/route';

export function Home() {
  const now = new Date();
  const today = logicalDate(now, settings.value.dayStartHour);
  return (
    <div class="page">
      <header class="page-header">
        <p class="kicker">{formatLongDate(today)}</p>
        <h1>{greeting(now)}.</h1>
        <p class="lede">Wie geht es dir heute?</p>
      </header>

      <section class="hero-card">
        <div class="hero-card__glow" aria-hidden="true" />
        <p class="hero-card__label">Wenn es gerade schwer ist</p>
        <button class="orb" onClick={() => setMigraineMode(true)} data-testid="migraine-on">
          <span class="orb__title">Migräne-Modus</span>
          <span class="orb__sub">ruhige, dunkle Ansicht</span>
        </button>
        <p class="hero-card__hint">Bleibt aktiv, bis du ihn beendest.</p>
      </section>

      <section class="card">
        <h2 class="card__title">Heute</h2>
        <p class="muted">
          Check-in, Schlaf, Episoden und Medikamente kommen mit dem nächsten Ausbauschritt.
        </p>
      </section>

      {/* Nur wenn etwas nicht stimmt – sonst bleibt die Startseite ruhig. */}
      {persisted.value === false && (
        <button class="notice" onClick={() => go('einstellungen')}>
          Der Browser hat dauerhaften Speicher noch nicht bestätigt. Sichere deine Daten ab und zu – mehr in den
          Einstellungen.
        </button>
      )}
    </div>
  );
}
