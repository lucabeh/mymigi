import { useEffect, useState } from 'preact/hooks';
import { Sheet } from '../components/Sheet';
import { Chips } from '../components/Chips';
import { GRADIENTS, Slider } from '../components/Slider';
import { PainScale } from '../components/PainScale';
import { useLive } from '../data/live';
import {
  addRelief,
  addSymptoms,
  allPains,
  checkins,
  getActiveEpisode,
  listCatalog,
  reliefEntries,
  saveCatalogItem,
  saveCheckin,
  updateRelief,
} from '../data/repo';
import { db } from '../db/db';
import { softDelete, undoDelete, UNDO_WINDOW_MS } from '../db/softDelete';
import { GroupedChips } from '../components/GroupedChips';
import { AutoText } from '../components/AutoText';
import {
  RELIEF_DETAIL_HINTS,
  RELIEF_GROUPS,
  SYMPTOM_GROUPS,
  BODY_REGIONS,
  CHECKIN_SCALES,
  RELIEF_RATINGS,
  SYMPTOM_LEVELS,
  scaleWord,
  type CatalogItem,
  type Checkin,
  type ReliefEntry,
} from '../domain/tracking';
import { DEFAULT_PLAN, upcoming, type ProphylaxisPlan } from '../domain/prophylaxis';
import { formatLongDate } from '../lib/day';
import { intensityLabel } from '../domain/episodes';
import { settings, updateSetting } from '../state/app';
import { closeSheet, openSheet } from '../state/sheets';
import { currentDay, stampCurrent } from '../state/sleep';
import { showToast } from '../state/toast';

const migraineMode = () => settings.value.migraineMode;
const undoToast = (text: string, undo: () => Promise<void>) =>
  showToast(text, { action: { label: 'Rückgängig', run: () => void undo() }, ms: UNDO_WINDOW_MS });

// ---------- Check-in ----------

export function CheckinSheet({ id }: { id: string | null }) {
  const existing = useLive(async () => (id ? checkins().get(id) : undefined), [id], undefined as Checkin | undefined);
  const [v, setV] = useState<{ mood: number | null; energy: number | null; stress: number | null }>({ mood: null, energy: null, stress: null });
  const [note, setNote] = useState('');
  useEffect(() => {
    if (existing) {
      setV({ mood: existing.mood, energy: existing.energy, stress: existing.stress });
      setNote(existing.note);
    }
  }, [existing?.id]);
  async function save() {
    const at = existing ? { date: existing.date, time: existing.time, partOfDay: existing.partOfDay } : stampCurrent();
    await saveCheckin({ id: id ?? undefined, ...at, ...v, note: note.trim() });
    showToast('Check-in gespeichert.');
    closeSheet();
  }
  const keys = ['mood', 'energy', 'stress'] as const;
  return (
    <Sheet
      title="Wie geht es dir?"
      onClose={closeSheet}
      testId="sheet-checkin"
      footer={
        <button class="btn btn--wide" onClick={save} data-testid="save-checkin">
          Speichern
        </button>
      }
    >
      <p class="muted small">Alles freiwillig – lass weg, was du gerade nicht einschätzen magst.</p>
      {keys.map((k) => (
        <Slider
          key={k}
          testId={`slider-${k}`}
          label={CHECKIN_SCALES[k].label}
          low={CHECKIN_SCALES[k].low}
          high={CHECKIN_SCALES[k].high}
          word={(n) => scaleWord(CHECKIN_SCALES[k].words, n)}
          gradient={GRADIENTS.redToGreen}
          invert={k === 'stress'}
          value={v[k]}
          onChange={(n) => setV({ ...v, [k]: n })}
        />
      ))}
      <label class="field">
        <span>Notiz (optional)</span>
        <textarea class="input textarea" value={note} onInput={(e) => setNote((e.currentTarget as HTMLTextAreaElement).value)} />
      </label>
      {existing && (
        <button
          class="btn btn--ghost btn--danger-text"
          onClick={async () => {
            await softDelete(db, 'checkins', existing.id);
            closeSheet();
            undoToast('Check-in gelöscht.', () => undoDelete(db, 'checkins', existing.id));
          }}
        >
          Check-in löschen
        </button>
      )}
    </Sheet>
  );
}

// ---------- Symptome ----------

type Pick = { level: number | null; bodyRegions: string[] };

export function SymptomSheet({ episodeId }: { episodeId: string | null }) {
  const large = migraineMode();
  const catalog = useLive(() => listCatalog('symptoms'), [], [] as CatalogItem[]);
  const [picked, setPicked] = useState<Record<string, Pick>>({});
  const toggle = (id: string) => {
    const next = { ...picked };
    if (next[id]) delete next[id];
    else next[id] = { level: null, bodyRegions: [] };
    setPicked(next);
  };
  async function save() {
    const ids = Object.keys(picked);
    if (!ids.length) return closeSheet();
    const epId = episodeId ?? (await getActiveEpisode())?.id ?? null;
    await addSymptoms(ids.map((symptomId) => ({ symptomId, ...picked[symptomId] })), stampCurrent(), epId);
    showToast(`${ids.length} Symptom${ids.length > 1 ? 'e' : ''} gespeichert.`);
    closeSheet();
  }
  return (
    <Sheet
      title="Welche Symptome?"
      onClose={closeSheet}
      testId="sheet-symptoms"
      footer={
        <button class={'btn btn--wide' + (large ? ' btn--xl' : '')} onClick={save} disabled={!Object.keys(picked).length} data-testid="save-symptoms">
          Speichern
        </button>
      }
    >
      <p class="muted small">Auch ohne Kopfschmerz. Mehrere möglich.</p>
      <GroupedChips items={catalog} groups={SYMPTOM_GROUPS} table="symptoms" large={large} isOn={(id) => !!picked[id]} onTap={(c) => toggle(c.id)} />
      {!large &&
        catalog
          .filter((c) => picked[c.id])
          .map((c) => (
            <div key={c.id} class="sym-detail">
              <p class="field-label">{c.name}</p>
              <Chips
                label={`${c.name}: Stärke`}
                options={SYMPTOM_LEVELS.map((l, i) => ({ value: i + 1, label: l }))}
                value={picked[c.id].level}
                allowNone
                onChange={(level) => setPicked({ ...picked, [c.id]: { ...picked[c.id], level } })}
              />
              {c.withBody && (
                <div class="chips chips--small" role="group" aria-label={`${c.name}: wo?`}>
                  {BODY_REGIONS.map((r) => {
                    const on = picked[c.id].bodyRegions.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        aria-pressed={on}
                        class={'chip' + (on ? ' is-on' : '')}
                        onClick={() => {
                          const cur = picked[c.id].bodyRegions;
                          setPicked({ ...picked, [c.id]: { ...picked[c.id], bodyRegions: on ? cur.filter((x) => x !== r.id) : [...cur, r.id] } });
                        }}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
      {!large && (
        <button class="link small" onClick={() => openSheet({ type: 'catalog', table: 'symptoms' }, { stack: true })}>
          Symptom fehlt? Liste bearbeiten
        </button>
      )}
    </Sheet>
  );
}

// ---------- Selbsthilfe ----------

export function ReliefSheet({ episodeId }: { episodeId: string | null }) {
  const large = migraineMode();
  const catalog = useLive(() => listCatalog('reliefMeasures'), [], [] as CatalogItem[]);
  async function pick(c: CatalogItem) {
    const epId = episodeId ?? (await getActiveEpisode())?.id ?? null;
    const latest = epId
      ? (await allPains()).filter((p) => p.episodeId === epId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]
      : undefined;
    const entry = await addRelief(c.id, stampCurrent(), epId, latest?.intensity ?? null);
    if (c.name === 'Atemübung') return openSheet({ type: 'breathing' });
    if (large) {
      showToast(`${c.name} eingetragen. Ob es geholfen hat, kannst du später ergänzen.`, { ms: 5000 });
      return closeSheet();
    }
    // Im Tag-Modus direkt „Was genau?“ und „Hat es geholfen?“ anbieten
    openSheet({ type: 'reliefEdit', id: entry.id });
  }
  return (
    <Sheet title="Was tust du dir Gutes?" onClose={closeSheet} testId="sheet-relief">
      <GroupedChips items={catalog} groups={RELIEF_GROUPS} table="reliefMeasures" large={large} onTap={pick} />
      <p class="muted small">Ein Tipp trägt die Maßnahme mit der Uhrzeit jetzt ein.</p>
      {!large && (
        <button class="link small" onClick={() => openSheet({ type: 'catalog', table: 'reliefMeasures' }, { stack: true })}>
          Maßnahme fehlt? Liste bearbeiten
        </button>
      )}
    </Sheet>
  );
}

export function ReliefEditSheet({ id }: { id: string }) {
  const entry = useLive(() => reliefEntries().get(id), [id], undefined as ReliefEntry | undefined);
  const catalog = useLive(() => listCatalog('reliefMeasures', true), [], [] as CatalogItem[]);
  if (!entry) return null;
  const name = catalog.find((c) => c.id === entry.measureId)?.name ?? 'Maßnahme';
  const hints = RELIEF_DETAIL_HINTS[name] ?? [];
  return (
    <Sheet title={name} onClose={closeSheet} testId="sheet-relief-edit">
      <p class="muted small">
        {entry.time ? `${entry.time} Uhr` : ''}
        {entry.painBefore !== null ? ` · Schmerz vorher ${entry.painBefore} (${intensityLabel(entry.painBefore)})` : ''}
      </p>
      <div class="field-group">
        <AutoText
          label="Was genau? (optional)"
          value={entry.detail ?? ''}
          placeholder={hints.length ? `z. B. ${hints.slice(0, 2).join(', ')}` : 'z. B. wo oder womit'}
          onSave={(v) => updateRelief(id, { detail: v })}
          key={entry.detail === undefined ? 'empty' : 'set'}
        />
        {hints.length > 0 && (
          <div class="chips chips--small">
            {hints.map((h) => (
              <button key={h} type="button" class={'chip' + (entry.detail === h ? ' is-on' : '')} onClick={() => updateRelief(id, { detail: entry.detail === h ? '' : h })}>
                {h}
              </button>
            ))}
          </div>
        )}
      </div>
      <div class="field-group">
        <p class="field-label">Hat es geholfen?</p>
        <Chips
          label="Hat es geholfen?"
          options={RELIEF_RATINGS.map((l, i) => ({ value: i, label: l }))}
          value={entry.rating}
          allowNone
          onChange={(rating) => updateRelief(id, { rating })}
        />
      </div>
      <div class="field-group">
        <p class="field-label">Schmerz danach (optional)</p>
        <PainScale value={entry.painAfter} onChange={(n) => updateRelief(id, { painAfter: n })} />
        {entry.painAfter !== null && (
          <button class="link small" onClick={() => updateRelief(id, { painAfter: null })} data-testid="clear-pain-after">
            Angabe entfernen
          </button>
        )}
      </div>
      <p class="muted small">Änderungen werden sofort gespeichert.</p>
      <button
        class="btn btn--ghost btn--danger-text"
        onClick={async () => {
          await softDelete(db, 'reliefEntries', id);
          closeSheet();
          undoToast(`${name} gelöscht.`, () => undoDelete(db, 'reliefEntries', id));
        }}
      >
        Eintrag löschen
      </button>
    </Sheet>
  );
}

// ---------- Atemübung ----------

const BOX = [
  { key: 'ein', text: 'Einatmen' },
  { key: 'halten-oben', text: 'Halten' },
  { key: 'aus', text: 'Ausatmen' },
  { key: 'halten-unten', text: 'Halten' },
] as const;

/** Box-Atmung: 4 Sekunden ein – halten – aus – halten. */
export function BreathingSheet() {
  const large = migraineMode();
  const [step, setStep] = useState(0);
  const [sec, setSec] = useState(4);
  const [rounds, setRounds] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      if (sec > 1) return setSec(sec - 1);
      setSec(4);
      const next = (step + 1) % 4;
      if (next === 0) setRounds(rounds + 1);
      setStep(next);
    }, 1000);
    return () => clearTimeout(t);
  }, [sec, step, rounds]);
  const phase = BOX[step];
  return (
    <Sheet title="Box-Atmung" onClose={closeSheet} testId="sheet-breathing">
      <div class="breath">
        {/* Im Migräne-Modus ohne Bewegung – nur der Text wechselt */}
        {!large && (
          <div class={'breath__circle is-' + phase.key} aria-hidden="true">
            <span class="breath__count">{sec}</span>
          </div>
        )}
        <p class="breath__text" aria-live="polite">
          {phase.text}
          {large ? ` · ${sec}` : ''}
        </p>
        <p class="muted small">{rounds > 0 ? `${rounds} ${rounds === 1 ? 'Runde' : 'Runden'}` : 'je 4 Sekunden: ein – halten – aus – halten'}</p>
      </div>
      <button class="btn btn--ghost btn--wide" onClick={closeSheet}>
        Fertig
      </button>
    </Sheet>
  );
}

// ---------- Kataloge bearbeiten ----------

export function CatalogSheet({ table }: { table: 'symptoms' | 'reliefMeasures' }) {
  const items = useLive(() => listCatalog(table, true), [table], [] as CatalogItem[]);
  const [draft, setDraft] = useState('');
  const groups = table === 'symptoms' ? SYMPTOM_GROUPS : RELIEF_GROUPS;
  const [group, setGroup] = useState<string>('other');
  const add = async () => {
    if (!draft.trim()) return;
    await saveCatalogItem(table, { name: draft, withBody: false, group });
    setDraft('');
  };
  return (
    <Sheet title={table === 'symptoms' ? 'Symptome' : 'Selbsthilfe'} onClose={closeSheet} testId="sheet-catalog">
      <div class="add-row">
        <input class="input" value={draft} placeholder="Neu hinzufügen" onInput={(e) => setDraft((e.currentTarget as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && add()} data-testid="catalog-input" />
        <button class="btn btn--small" onClick={add} disabled={!draft.trim()} data-testid="catalog-add">
          Hinzufügen
        </button>
      </div>
      <Chips label="Bereich" options={groups.map((g) => ({ value: g.id, label: g.label }))} value={group} onChange={(g) => g && setGroup(g)} />
      <ul class="rows">
        {items.map((i) => (
          <li key={i.id} class={(i.hidden ? 'is-hidden ' : '') + `g-${i.group ?? 'other'}`}>
            <span class="dot" style={{ background: 'var(--g-on)' }} />
            <span class="rows__main">{i.name}</span>
            <button class="btn btn--small btn--ghost" onClick={() => saveCatalogItem(table, { id: i.id, name: i.name, hidden: !i.hidden })}>
              {i.hidden ? 'Anzeigen' : 'Ausblenden'}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

// ---------- Prophylaxe einrichten / ändern ----------

export function ProphylaxisSheet() {
  const cur = settings.value.prophylaxis;
  const [p, setP] = useState<ProphylaxisPlan>(cur ?? { ...DEFAULT_PLAN, name: '', nextDate: currentDay() });
  const num = (k: keyof ProphylaxisPlan, label: string, hint?: string, min = 0) => (
    <label class="field">
      <span>
        {label}
        {hint && <small class="muted"> · {hint}</small>}
      </span>
      <input
        class="input"
        type="number"
        inputMode="numeric"
        min={min}
        value={p[k] as number}
        onInput={(e) => setP({ ...p, [k]: Math.max(min, Number((e.currentTarget as HTMLInputElement).value) || 0) })}
        data-testid={`pro-${k}`}
      />
    </label>
  );
  async function save() {
    await updateSetting('prophylaxis', { ...p, name: p.name.trim() || 'Prophylaxe' });
    showToast('Prophylaxe gespeichert.');
    closeSheet();
  }
  return (
    <Sheet
      title="Prophylaxe & Rezept"
      onClose={closeSheet}
      testId="sheet-prophylaxis"
      footer={
        <button class="btn btn--wide" onClick={save} data-testid="save-prophylaxis">
          Speichern
        </button>
      }
    >
      <p class="muted small">Diese Angaben bleiben nur auf deinem Gerät. Die App rechnet nur mit deinen Werten und ändert nichts am Behandlungsplan.</p>
      <label class="field">
        <span>Präparat</span>
        <input class="input" value={p.name} placeholder="Name des Präparats" onInput={(e) => setP({ ...p, name: (e.currentTarget as HTMLInputElement).value })} data-testid="pro-name" />
      </label>
      <label class="field">
        <span>Form</span>
        <input class="input" value={p.form} onInput={(e) => setP({ ...p, form: (e.currentTarget as HTMLInputElement).value })} />
      </label>
      <label class="field">
        <span>Nächster Termin</span>
        <input class="input" type="date" value={p.nextDate} onInput={(e) => setP({ ...p, nextDate: (e.currentTarget as HTMLInputElement).value || p.nextDate })} data-testid="pro-next" />
      </label>
      <div class="field-group">
        <p class="field-label">Wie oft?</p>
        <Chips
          label="Abstand"
          options={[
            { value: 14, label: 'Alle 2 Wochen' },
            { value: 28, label: 'Alle 4 Wochen' },
            { value: 56, label: 'Alle 8 Wochen' },
            { value: 84, label: 'Alle 12 Wochen' },
          ]}
          value={[14, 28, 56, 84].includes(p.intervalDays) ? p.intervalDays : null}
          onChange={(v) => v && setP({ ...p, intervalDays: v })}
        />
        {num('intervalDays', 'Oder genau alle … Tage', '4 Wochen = 28 Tage', 1)}
        <p class="small" data-testid="pro-preview">
          Nächste Termine: {upcoming(p, 4).map((d) => formatLongDate(d).replace(/^(\w+), /, (_, w: string) => w.slice(0, 2) + ' ')).join(' → ')}
        </p>
      </div>
      {num('perPrescription', 'Dosen pro Rezept', '1 = monatlich, 3 = Vierteljahr', 1)}
      {num('atHome', 'Davon gerade zu Hause')}
      {num('reserve', 'Reserve, die immer zusätzlich da sein soll')}
      {num('leadDays', 'Rezept so viele Tage vorher besorgen', 'Standard 14')}
    </Sheet>
  );
}
