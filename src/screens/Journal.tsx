import { Plus } from 'lucide-preact';
import { PageHeader } from '../components/PageHeader';
import { useJournal } from '../data/today';
import { episodeStats, KIND_LABEL, PART_LABEL, peakIntensity, intensityLabel, type Episode } from '../domain/episodes';
import { EFFECT_LABELS, type MedIntake } from '../domain/meds';
import { formatLongDate, logicalDate } from '../lib/day';
import { settings } from '../state/app';
import { openSheet } from '../state/sheets';

const MONTH = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });
const short = (iso: string) => formatLongDate(iso).replace(/^\w+, /, '');

type Item = { kind: 'episode'; date: string; ep: Episode } | { kind: 'intake'; date: string; intake: MedIntake };

const part = (p: Episode['startPart']) => (p ? PART_LABEL[p].toLowerCase() : '');

/** „5. Dezember, vormittags bis abends“ bzw. „5. Dezember, abends – 7. Dezember, mittags“ */
export function episodeRange(ep: Episode): string {
  const start = [short(ep.startDate), part(ep.startPart)].filter(Boolean).join(', ');
  if (!ep.endDate) return `seit ${start}`;
  if (ep.endDate === ep.startDate) {
    return ep.endPart && ep.endPart !== ep.startPart ? `${start} bis ${part(ep.endPart)}` : start;
  }
  return `${start} – ${[short(ep.endDate), part(ep.endPart)].filter(Boolean).join(', ')}`;
}

export function Journal() {
  const j = useJournal();
  const today = logicalDate(new Date(), settings.value.dayStartHour);
  const monthStart = today.slice(0, 8) + '01';
  const stats = episodeStats(j.episodes, monthStart, today, today);
  const medName = (id: string) => j.meds.find((m) => m.id === id)?.name ?? 'Medikament';

  const items: Item[] = [
    ...j.episodes.map((ep) => ({ kind: 'episode' as const, date: ep.startDate, ep })),
    // Einnahmen ohne Episode (z. B. vorbeugend) separat zeigen
    ...j.intakes.filter((i) => !i.episodeId).map((intake) => ({ kind: 'intake' as const, date: intake.date, intake })),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const groups = new Map<string, Item[]>();
  for (const it of items) {
    const key = it.date.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }

  return (
    <div class="page">
      <PageHeader title="Journal" />

      <section class="stats" aria-label="Dieser Monat">
        <div>
          <strong data-testid="stat-days">{stats.migraineDays}</strong>
          <span>Migränetage</span>
        </div>
        <div>
          <strong data-testid="stat-attacks">{stats.attacks}</strong>
          <span>Attacken</span>
        </div>
        <div>
          <strong>{stats.headacheDays}</strong>
          <span>Kopfschmerztage</span>
        </div>
      </section>
      <p class="muted small stats-note">{MONTH.format(new Date(today))} bis heute. Eine Migräne über mehrere Tage zählt als eine Attacke.</p>

      <button class="btn btn--ghost" onClick={() => openSheet({ type: 'retro' })}>
        <Plus size={18} strokeWidth={1.6} /> Episode nachtragen
      </button>

      {j.loaded && items.length === 0 && (
        <section class="card card--quiet">
          <p class="muted">Noch keine Einträge. Was du auf der Startseite oder im Migräne-Modus einträgst, erscheint hier.</p>
        </section>
      )}

      {[...groups.entries()].map(([month, list]) => (
        <section key={month} class="month">
          <h2 class="month__title">{MONTH.format(new Date(month + '-01T12:00'))}</h2>
          <ul class="timeline">
            {list.map((it) =>
              it.kind === 'episode' ? (
                <li key={it.ep.id}>
                  <button class="entry" onClick={() => openSheet({ type: 'episode', id: it.ep.id })} data-testid="journal-episode">
                    <span class={'entry__mark kind-' + it.ep.kind} />
                    <span class="entry__body">
                      <span class="entry__title">
                        {KIND_LABEL[it.ep.kind]}
                        {!it.ep.endDate && <em class="badge">läuft</em>}
                      </span>
                      <span class="muted small">{episodeRange(it.ep)}</span>
                      <EpisodeMeta ep={it.ep} />
                    </span>
                  </button>
                </li>
              ) : (
                <li key={it.intake.id}>
                  <button class="entry" onClick={() => openSheet({ type: 'intakeEdit', id: it.intake.id })}>
                    <span class="entry__mark kind-med" />
                    <span class="entry__body">
                      <span class="entry__title">{medName(it.intake.medicationId)}</span>
                      <span class="muted small">
                        {short(it.intake.date)}
                        {it.intake.effect !== null ? ` · Wirkung ${EFFECT_LABELS[it.intake.effect]}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
        </section>
      ))}
    </div>
  );

  function EpisodeMeta({ ep }: { ep: Episode }) {
    const peak = peakIntensity(j.pains, ep.id);
    const n = j.intakes.filter((i) => i.episodeId === ep.id).length;
    const parts = [peak !== null ? `stärkster Wert ${peak} (${intensityLabel(peak)})` : null, n ? `${n} Medikament${n > 1 ? 'e' : ''}` : null].filter(Boolean);
    return parts.length ? <span class="muted small">{parts.join(' · ')}</span> : null;
  }
}
