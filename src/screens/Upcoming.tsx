import { PageHeader } from '../components/PageHeader';

const CONTENT = {
  journal: {
    title: 'Journal',
    lede: 'Hier erscheinen deine Tage als ruhige Chronik – mit allem, was du eingetragen hast, auch nachträglich ergänzbar.',
    items: ['Tagesansicht mit allen Einträgen', 'Episoden über mehrere Tage', 'Nachtragen und Bearbeiten'],
  },
  zyklus: {
    title: 'Zyklus',
    lede: 'Periode, Stärke pro Tag und PMS-Symptome. Prognosen werden immer als Schätzung gekennzeichnet.',
    items: ['Periode mit Beginn, Ende und Stärke', 'Phasen als Schätzung', 'Zusammenhang mit Migränetagen'],
  },
  insights: {
    title: 'Insights',
    lede: 'Auswertungen nennen immer Zeitraum und Anzahl der Einträge. Ein Zusammenhang ist kein Beweis für eine Ursache.',
    items: ['Migränetage und Attacken getrennt', 'Zeitspur-Diagramm', 'Hinweise zur Medikamenten-Häufigkeit'],
  },
} as const;

export function Upcoming({ which }: { which: keyof typeof CONTENT }) {
  const c = CONTENT[which];
  return (
    <div class="page">
      <PageHeader kicker="In Vorbereitung" title={c.title}>
        {c.lede}
      </PageHeader>
      <section class="card card--quiet">
        <h2 class="card__title">Was hier entsteht</h2>
        <ul class="plain-list">
          {c.items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
        <p class="muted small">Dieser Bereich ist noch leer – es werden keine Daten vorgetäuscht.</p>
      </section>
    </div>
  );
}
