import { HardDrive, ShieldCheck, WifiOff } from 'lucide-preact';
import { APP } from '../config/app';
import { formatLongDate, greeting, logicalDate } from '../lib/day';
import { offlineReady } from '../state/pwa';
import { persisted, setMigraineMode, settings } from '../state/app';

export function Home() {
  const now = new Date();
  const today = logicalDate(now, settings.value.dayStartHour);
  return (
    <div class="page">
      <header class="page-header">
        <p class="kicker">{formatLongDate(today)}</p>
        <h1>{greeting(now)}.</h1>
        <p class="lede">Wie geht es dir heute? Alles, was du einträgst, bleibt auf diesem Gerät.</p>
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
          Check-in, Schlaf, Episoden und Medikamente kommen mit dem nächsten Ausbauschritt. Das Fundament – sichere
          Speicherung, Sicherungen und Offline-Betrieb – ist bereits aktiv.
        </p>
      </section>

      <ul class="status-list" aria-label="Status">
        <li>
          <ShieldCheck size={18} strokeWidth={1.6} />
          <span>Kein Konto, keine Cloud – Daten nur lokal</span>
        </li>
        <li>
          <HardDrive size={18} strokeWidth={1.6} />
          <span>
            {persisted.value === true
              ? 'Dauerhafter Speicher vom Browser bestätigt'
              : 'Dauerhafter Speicher noch nicht bestätigt – regelmäßig sichern'}
          </span>
        </li>
        <li>
          <WifiOff size={18} strokeWidth={1.6} />
          <span>{offlineReady.value ? `${APP.name} funktioniert auch offline` : 'Offline-Modus wird vorbereitet …'}</span>
        </li>
      </ul>
    </div>
  );
}
