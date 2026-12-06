import { useEffect, useState } from 'preact/hooks';
import { Sheet } from '../components/Sheet';
import { RELIEF_RATINGS, SYMPTOM_LEVELS, bodyLabel, type CatalogItem, type ReliefEntry, type SymptomEntry } from '../domain/tracking';
import { BreathingSheet, CatalogSheet, CheckinSheet, ProphylaxisSheet, ReliefEditSheet, ReliefSheet, SymptomSheet } from './TrackingSheets';
import { Disclosure } from '../components/Disclosure';
import { TensionToggle } from '../components/TensionToggle';
import { HeadMap } from '../components/HeadMap';
import { locationSummary } from '../domain/head';
import { TimePicker, type DateTime } from '../components/TimePicker';
import { AutoText } from '../components/AutoText';
import { Chips } from '../components/Chips';
import { PainScale } from '../components/PainScale';
import { WhenPicker, type When } from '../components/WhenPicker';
import { useLive } from '../data/live';
import {
  addIntake,
  addPain,
  allPains,
  endEpisode,
  episodes,
  getActiveEpisode,
  intakes,
  listMedications,
  medications,
  saveMedication,
  softDeleteEpisode,
  startEpisode,
  updateEpisode,
  updateIntake,
  allSymptomEntries,
  allReliefEntries,
  listCatalog,
  sleepTable,
  updateSleep,
} from '../data/repo';
import { softDelete, undoDelete } from '../db/softDelete';
import { db } from '../db/db';
import {
  KIND_LABEL,
  PART_LABEL,
  STRONG_PAIN,
  intensityBand,
  intensityLabel,
  partOfDayForHour,
  whenLabel,
  type PartOfDay,
  validateEpisode,
  type Episode,
  type EpisodeKind,
  type PainEntry,
} from '../domain/episodes';
import {
  CATEGORY_LABEL,
  EFFECT_LABELS,
  REASON_LABEL,
  type IntakeReason,
  type MedCategory,
  type MedIntake,
  type Medication,
} from '../domain/meds';
import { formatLongDate } from '../lib/day';
import { setMigraineMode, settings } from '../state/app';
import { stampCurrent } from '../state/sleep';
import { formatDuration, sleepMinutes, type SleepEntry } from '../domain/sleep';
import { closeAllSheets, closeSheet, openSheet, sheet, type SheetRequest } from '../state/sheets';
import { showToast } from '../state/toast';
import { UNDO_WINDOW_MS } from '../db/softDelete';

const REASON_OPTIONS = (Object.keys(REASON_LABEL) as IntakeReason[]).map((r) => ({ value: r, label: REASON_LABEL[r] }));
const EFFECT_OPTIONS = EFFECT_LABELS.map((l, i) => ({ value: i, label: l }));
const CATEGORY_OPTIONS = (Object.keys(CATEGORY_LABEL) as MedCategory[]).map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));

const migraineMode = () => settings.value.migraineMode;
const nowWhen = (): When => {
  const s = stampCurrent();
  return { date: s.date, partOfDay: s.partOfDay };
};
/** Uhrzeit nur speichern, wenn „jetzt“ unverändert übernommen wurde. */
function timeFor(w: When): string | null {
  const s = stampCurrent();
  return w.date === s.date && w.partOfDay === s.partOfDay ? s.time : null;
}

function undoToast(text: string, undo: () => Promise<void>) {
  showToast(text, { action: { label: 'Rückgängig', run: () => void undo() }, ms: UNDO_WINDOW_MS });
}

/** Nach einem starken Schmerz-Eintrag höchstens FRAGEN – nie automatisch wechseln. */
function afterPain(n: number) {
  if (n >= STRONG_PAIN && !migraineMode()) openSheet({ type: 'askMigraineMode' });
  else closeSheet();
}

export function SheetHost() {
  const s = sheet.value;
  if (!s) return null;
  // key erzwingt frischen Zustand für jede neue Anfrage
  return <SheetSwitch key={JSON.stringify(s)} req={s} />;
}

function SheetSwitch({ req }: { req: SheetRequest }) {
  switch (req.type) {
    case 'startEpisode':
      return <StartEpisodeSheet kind={req.kind} />;
    case 'endEpisode':
      return <EndEpisodeSheet episodeId={req.episodeId} />;
    case 'retro':
      return <RetroSheet />;
    case 'pain':
      return <PainSheet episodeId={req.episodeId} />;
    case 'head':
      return <HeadSheet episodeId={req.episodeId} />;
    case 'intake':
      return <IntakeSheet episodeId={req.episodeId} />;
    case 'intakeEdit':
      return <IntakeEditSheet id={req.id} />;
    case 'episode':
      return <EpisodeSheet id={req.id} />;
    case 'med':
      return <MedSheet id={req.id} />;
    case 'sleep':
      return <SleepSheet id={req.id} />;
    case 'checkin':
      return <CheckinSheet id={req.id} />;
    case 'symptoms':
      return <SymptomSheet episodeId={req.episodeId} />;
    case 'relief':
      return <ReliefSheet episodeId={req.episodeId} />;
    case 'reliefEdit':
      return <ReliefEditSheet id={req.id} />;
    case 'breathing':
      return <BreathingSheet />;
    case 'prophylaxis':
      return <ProphylaxisSheet />;
    case 'catalog':
      return <CatalogSheet table={req.table} />;
    case 'askMigraineMode':
      return <AskModeSheet />;
    case 'exitMigraine':
      return <ExitMigraineSheet episodeId={req.episodeId} />;
  }
}

// ---------- Episode starten ----------

function StartEpisodeSheet({ kind: initialKind }: { kind: EpisodeKind }) {
  const [kind, setKind] = useState<EpisodeKind>(initialKind);
  const [when, setWhen] = useState<When>(nowWhen());
  const [pain, setPain] = useState<number | null>(null);
  const [locations, setLocations] = useState<string[]>([]);
  async function save() {
    const ep = await startEpisode({ kind, startDate: when.date, startPart: when.partOfDay, locations });
    if (pain !== null) await addPain({ intensity: pain, date: when.date, time: timeFor(when), partOfDay: when.partOfDay, episodeId: ep.id });
    showToast(`${KIND_LABEL[kind]} eingetragen. Alles weitere gehört jetzt dazu.`);
    if (pain !== null) afterPain(pain);
    else closeSheet();
  }
  return (
    <Sheet
      title="Ich habe Migräne"
      onClose={closeSheet}
      testId="sheet-start"
      footer={
        <button class="btn btn--wide" onClick={save} data-testid="save-start">
          Beginn speichern
        </button>
      }
    >
      <TensionToggle kind={kind} onChange={setKind} />
      <WhenPicker label="Seit wann" value={when} onChange={setWhen} />
      <div class="field-group">
        <p class="field-label">Wie stark gerade? (optional)</p>
        <PainScale value={pain} onChange={setPain} />
      </div>
      <div class="field-group">
        <p class="field-label">Wo tut es weh? (optional)</p>
        <HeadMap value={locations} onChange={setLocations} />
      </div>
    </Sheet>
  );
}

// ---------- Episode beenden ----------

function EndEpisodeSheet({ episodeId }: { episodeId: string }) {
  const [when, setWhen] = useState<When>(nowWhen());
  const ep = useLive(() => episodes().get(episodeId), [episodeId], undefined);
  const err = ep ? validateEpisode({ startDate: ep.startDate, endDate: when.date }) : null;
  async function save() {
    await endEpisode(episodeId, when.date, when.partOfDay);
    showToast('Gut, dass es vorbei ist. Details kannst du jederzeit im Journal ergänzen.');
    closeSheet();
  }
  return (
    <Sheet
      title={ep ? `${KIND_LABEL[ep.kind]} ist vorbei` : 'Vorbei'}
      onClose={closeSheet}
      footer={
        <button class="btn btn--wide" disabled={!!err} onClick={save} data-testid="save-end">
          Ende speichern
        </button>
      }
    >
      <WhenPicker label="Seit wann vorbei" value={when} onChange={setWhen} />
      {err && <p class="error">{err}</p>}
    </Sheet>
  );
}

// ---------- Nachtragen ----------

function RetroSheet() {
  const [kind, setKind] = useState<EpisodeKind>('migraine');
  const [start, setStart] = useState<When>({ date: nowWhen().date, partOfDay: null });
  const [end, setEnd] = useState<When>({ date: nowWhen().date, partOfDay: null });
  const [peak, setPeak] = useState<number | null>(null);
  const [locations, setLocations] = useState<string[]>([]);
  const err = validateEpisode({ startDate: start.date, endDate: end.date });
  async function save() {
    const ep = await startEpisode({ kind, startDate: start.date, startPart: start.partOfDay, endDate: end.date, endPart: end.partOfDay, locations });
    if (peak !== null) await addPain({ intensity: peak, date: start.date, time: null, partOfDay: start.partOfDay, episodeId: ep.id });
    showToast(`${KIND_LABEL[kind]} nachgetragen.`);
    closeSheet();
  }
  return (
    <Sheet
      title="Migräne nachtragen"
      onClose={closeSheet}
      testId="sheet-retro"
      footer={
        <button class="btn btn--wide" disabled={!!err} onClick={save} data-testid="save-retro">
          Speichern
        </button>
      }
    >
      <p class="muted small">Zum Beispiel „heute hatte ich Migräne“: Beginn und Ende am selben Tag.</p>
      <TensionToggle kind={kind} onChange={setKind} />
      <WhenPicker
        label="Beginn"
        value={start}
        onChange={(w) => {
          setStart(w);
          if (end.date < w.date) setEnd({ ...end, date: w.date });
        }}
      />
      <WhenPicker label="Ende" value={end} onChange={setEnd} />
      {err && <p class="error">{err}</p>}
      <div class="field-group">
        <p class="field-label">Stärkster Schmerz (optional)</p>
        <PainScale value={peak} onChange={setPeak} />
      </div>
      <div class="field-group">
        <p class="field-label">Wo hat es weh getan? (optional)</p>
        <HeadMap value={locations} onChange={setLocations} />
      </div>
    </Sheet>
  );
}

// ---------- Schmerz ----------

function PainSheet({ episodeId }: { episodeId: string | null }) {
  const large = migraineMode();
  const [value, setValue] = useState<number | null>(null);
  const [when, setWhen] = useState<When>(nowWhen());
  async function save() {
    if (value === null) return;
    let epId = episodeId;
    if (!epId) {
      // Ohne laufende Episode: Migräne beginnt jetzt.
      const active = await getActiveEpisode();
      epId = active?.id ?? (await startEpisode({ kind: 'migraine', startDate: when.date, startPart: when.partOfDay })).id;
      if (!active) showToast('Migräne beginnt jetzt – eingetragen.');
      else showToast(`Schmerz ${value} gespeichert.`);
    } else showToast(`Schmerz ${value} gespeichert.`);
    await addPain({ intensity: value, date: when.date, time: timeFor(when), partOfDay: when.partOfDay, episodeId: epId });
    afterPain(value);
  }
  return (
    <Sheet
      title={episodeId || large ? 'Wie stark ist es jetzt?' : 'Wie stark ist der Schmerz?'}
      onClose={closeSheet}
      testId="sheet-pain"
      footer={
        <button class={'btn btn--wide' + (large ? ' btn--xl' : '')} disabled={value === null} onClick={save} data-testid="save-pain">
          Speichern
        </button>
      }
    >
      <PainScale large={large} value={value} onChange={setValue} />
      {!large && (
        <Disclosure label="Nicht jetzt, sondern früher?">
          <WhenPicker value={when} onChange={setWhen} />
        </Disclosure>
      )}
    </Sheet>
  );
}

// ---------- Kopfkarte ----------

function HeadSheet({ episodeId }: { episodeId: string | null }) {
  const large = migraineMode();
  const [value, setValue] = useState<string[] | null>(null);
  const [epId, setEpId] = useState<string | null>(episodeId);
  useEffect(() => {
    (async () => {
      const ep = episodeId ? await episodes().get(episodeId) : await getActiveEpisode();
      setEpId(ep?.id ?? null);
      setValue(ep?.locations ?? []);
    })();
  }, [episodeId]);
  async function save() {
    if (!value) return;
    if (epId) await updateEpisode(epId, { locations: value });
    else {
      const w = nowWhen();
      await startEpisode({ kind: 'migraine', startDate: w.date, startPart: w.partOfDay, locations: value });
      showToast('Migräne beginnt jetzt – eingetragen.');
    }
    if (epId) showToast(value.length ? `Gespeichert: ${locationSummary(value)}` : 'Keine Stelle ausgewählt.');
    closeSheet();
  }
  return (
    <Sheet
      title="Wo tut es weh?"
      onClose={closeSheet}
      testId="sheet-head"
      footer={
        <button class={'btn btn--wide' + (large ? ' btn--xl' : '')} disabled={!value} onClick={save} data-testid="save-head">
          Speichern
        </button>
      }
    >
      {value && <HeadMap large={large} value={value} onChange={setValue} />}
    </Sheet>
  );
}

// ---------- Medikament eintragen ----------

const nowDateTime = (): DateTime => {
  const s = stampCurrent();
  return { date: s.date, time: s.time ?? '' };
};
const partForTime = (t: string): PartOfDay | null => (t ? partOfDayForHour(Number(t.slice(0, 2))) : null);

function IntakeSheet({ episodeId }: { episodeId: string | null }) {
  const large = migraineMode();
  const meds = useLive(() => listMedications(), [], [] as Medication[]);
  const [medId, setMedId] = useState<string | null>(null);
  const [dose, setDose] = useState('');
  const [reason, setReason] = useState<IntakeReason>(episodeId || large ? 'migraine' : 'headache');
  const [at, setAt] = useState<DateTime>(nowDateTime());

  async function save(id = medId, d = dose) {
    if (!id) return;
    let epId = episodeId;
    if (!epId && reason === 'migraine') epId = (await getActiveEpisode())?.id ?? null;
    await addIntake({ medicationId: id, dose: d.trim(), reason, date: at.date, time: at.time || null, partOfDay: partForTime(at.time), episodeId: epId });
    const name = meds.find((m) => m.id === id)?.name ?? 'Medikament';
    showToast(`${name} eingetragen. Die Wirkung kannst du später ergänzen.`);
    closeSheet();
  }

  if (large) {
    return (
      <Sheet title="Welches Medikament?" onClose={closeSheet} testId="sheet-intake">
        <div class="big-list">
          {meds.map((m) => (
            <button key={m.id} class="big-choice" onClick={() => save(m.id, m.usualDose)}>
              <span>{m.name}</span>
              {m.usualDose && <span class="muted small">{m.usualDose}</span>}
            </button>
          ))}
        </div>
        <p class="muted small">Ein Tipp speichert mit deiner üblichen Dosis und der Uhrzeit jetzt.</p>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Medikament eintragen"
      onClose={closeSheet}
      testId="sheet-intake"
      footer={
        <button class="btn btn--wide" disabled={!medId} onClick={() => save()} data-testid="save-intake">
          Speichern
        </button>
      }
    >
      <Chips
        label="Medikament"
        options={meds.map((m) => ({ value: m.id, label: m.name }))}
        value={medId}
        onChange={(id) => {
          setMedId(id);
          setDose(meds.find((m) => m.id === id)?.usualDose ?? '');
        }}
      />
      <TimePicker value={at} onChange={setAt} />
      <label class="field">
        <span>Dosis (wie verordnet, optional)</span>
        <input class="input" value={dose} placeholder="z. B. 500 mg" onInput={(e) => setDose((e.currentTarget as HTMLInputElement).value)} />
      </label>
      <Chips label="Grund" options={REASON_OPTIONS} value={reason} onChange={(r) => r && setReason(r)} />
    </Sheet>
  );
}

// ---------- Einnahme bearbeiten (Wirkung später ergänzen) ----------

function IntakeEditSheet({ id }: { id: string }) {
  const intake = useLive(() => intakes().get(id), [id], undefined as MedIntake | undefined);
  const meds = useLive(() => listMedications(db, true), [], [] as Medication[]);
  if (!intake) return null;
  const med = meds.find((m) => m.id === intake.medicationId);
  const set = (patch: Partial<MedIntake>) => updateIntake(id, patch);
  return (
    <Sheet title={med?.name ?? 'Medikament'} onClose={closeSheet} testId="sheet-intake-edit">
      <p class="muted small">
        {formatLongDate(intake.date)}
        {intake.time ? ` · ${intake.time} Uhr` : intake.partOfDay ? ` · ${PART_LABEL[intake.partOfDay as keyof typeof PART_LABEL]}` : ''}
        {intake.dose ? ` · ${intake.dose}` : ''} · {REASON_LABEL[intake.reason]}
      </p>
      <div class="field-group">
        <p class="field-label">Wie gut hat es gewirkt?</p>
        <Chips label="Wirkung" options={EFFECT_OPTIONS} value={intake.effect} allowNone onChange={(v) => set({ effect: v })} />
      </div>
      <AutoText label="Nebenwirkungen" multiline value={intake.sideEffects} placeholder="z. B. müde, Engegefühl …" onSave={(v) => set({ sideEffects: v })} />
      <AutoText label="Dosis" value={intake.dose} onSave={(v) => set({ dose: v })} />
      <Chips label="Grund" options={REASON_OPTIONS} value={intake.reason} onChange={(r) => r && set({ reason: r })} />
      <TimePicker
        value={{ date: intake.date, time: intake.time ?? '' }}
        onChange={(v) => set({ date: v.date, time: v.time || null, partOfDay: partForTime(v.time) })}
      />
      <p class="muted small">Änderungen werden sofort gespeichert.</p>
      <button
        class="btn btn--ghost btn--danger-text"
        onClick={async () => {
          await softDelete(db, 'medIntakes', id);
          closeSheet();
          undoToast('Einnahme gelöscht.', () => undoDelete(db, 'medIntakes', id));
        }}
      >
        Eintrag löschen
      </button>
    </Sheet>
  );
}

// ---------- Episode im Detail: erst Zusammenfassung, dann Ändern ----------

function EpisodeSheet({ id }: { id: string }) {
  const ep = useLive(() => episodes().get(id), [id], undefined as Episode | undefined);
  const painList = useLive(
    async () => (await allPains()).filter((p) => p.episodeId === id).sort((a, b) => (a.date + (a.time ?? '') + a.createdAt < b.date + (b.time ?? '') + b.createdAt ? -1 : 1)),
    [id],
    [] as PainEntry[],
  );
  const intakeList = useLive(async () => (await intakes().where('episodeId').equals(id).toArray()).filter((i) => !i.deletedAt), [id], [] as MedIntake[]);
  const meds = useLive(() => listMedications(db, true), [], [] as Medication[]);
  const symList = useLive(async () => (await allSymptomEntries()).filter((x) => x.episodeId === id), [id], [] as SymptomEntry[]);
  const relList = useLive(async () => (await allReliefEntries()).filter((x) => x.episodeId === id), [id], [] as ReliefEntry[]);
  const symCat = useLive(() => listCatalog('symptoms', true), [], [] as CatalogItem[]);
  const relCat = useLive(() => listCatalog('reliefMeasures', true), [], [] as CatalogItem[]);
  if (!ep || ep.deletedAt) return null;
  const set = (patch: Partial<Episode>) => {
    const next = { ...ep, ...patch };
    if (validateEpisode(next)) return showToast('Das Ende kann nicht vor dem Beginn liegen.');
    return updateEpisode(id, patch);
  };
  const peak = painList.length ? Math.max(...painList.map((p) => p.intensity)) : null;
  return (
    <Sheet title={KIND_LABEL[ep.kind]} onClose={closeSheet} testId="sheet-episode">
      <div class="summary">
        <p>
          <span class="muted">Beginn</span> {whenLabel(ep.startDate, ep.startPart, { withDate: true })}
        </p>
        <p>
          <span class="muted">Ende</span>{' '}
          {ep.endDate ? whenLabel(ep.endDate, ep.endPart, { withDate: true }) : <em class="badge">läuft noch</em>}
        </p>
        {peak !== null && (
          <p>
            <span class="muted">Stärkster Wert</span> {peak} · {intensityLabel(peak)}
          </p>
        )}
        <p>
          <span class="muted">Wo</span>{' '}
          {ep.locations?.length ? locationSummary(ep.locations) : <span class="muted">noch nicht angegeben</span>}
        </p>
        <button class="btn btn--small btn--ghost" onClick={() => openSheet({ type: 'head', episodeId: id }, { stack: true })} data-testid="edit-head">
          Kopfkarte {ep.locations?.length ? 'ändern' : 'öffnen'}
        </button>
      </div>

      <section class="sub">
        <div class="sub__head">
          <h3>Verlauf</h3>
          {!ep.endDate && (
            <button class="btn btn--small btn--ghost" onClick={() => openSheet({ type: 'pain', episodeId: id }, { stack: true })}>
              Wie stark jetzt?
            </button>
          )}
        </div>
        {painList.length === 0 ? (
          <p class="muted small">Noch kein Schmerz-Wert.</p>
        ) : (
          <ol class="course">
            {painList.map((p) => (
              <li key={p.id}>
                <span class={`dot band-${intensityBand(p.intensity)}`} />
                <strong>{p.intensity}</strong>
                <span class="muted small">
                  {intensityLabel(p.intensity)} · {p.time ? `${whenLabel(p.date, null)} ${p.time}` : whenLabel(p.date, p.partOfDay)}
                </span>
                <button
                  class="icon-btn small"
                  aria-label="Schmerz-Eintrag löschen"
                  onClick={async () => {
                    await softDelete(db, 'painEntries', p.id);
                    undoToast('Schmerz-Wert gelöscht.', () => undoDelete(db, 'painEntries', p.id));
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section class="sub">
        <div class="sub__head">
          <h3>Medikamente</h3>
          <button class="btn btn--small btn--ghost" onClick={() => openSheet({ type: 'intake', episodeId: id }, { stack: true })}>
            + Medikament
          </button>
        </div>
        {intakeList.length === 0 ? (
          <p class="muted small">Keine Medikamente eingetragen.</p>
        ) : (
          <ul class="rows">
            {intakeList.map((i) => (
              <li key={i.id}>
                <button class="rows__btn" onClick={() => openSheet({ type: 'intakeEdit', id: i.id }, { stack: true })}>
                  <span class="rows__main">
                    {meds.find((m) => m.id === i.medicationId)?.name ?? 'Medikament'}
                    {i.time ? <span class="muted small"> · {i.time}</span> : null}
                  </span>
                  <span class="muted small">{i.effect === null ? 'Wirkung ergänzen' : `Wirkung: ${EFFECT_LABELS[i.effect]}`}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section class="sub">
        <div class="sub__head">
          <h3>Symptome</h3>
          <button class="btn btn--small btn--ghost" onClick={() => openSheet({ type: 'symptoms', episodeId: id }, { stack: true })}>
            + Symptome
          </button>
        </div>
        {symList.length === 0 ? (
          <p class="muted small">Keine Symptome eingetragen.</p>
        ) : (
          <ul class="rows">
            {symList.map((x) => (
              <li key={x.id}>
                <span class="rows__main">
                  {symCat.find((c) => c.id === x.symptomId)?.name ?? 'Symptom'}
                  {x.level ? <span class="muted small"> · {SYMPTOM_LEVELS[x.level - 1]}</span> : null}
                  {x.bodyRegions.length ? <span class="muted small"> · {x.bodyRegions.map(bodyLabel).join(', ')}</span> : null}
                </span>
                <button
                  class="icon-btn small"
                  aria-label="Symptom löschen"
                  onClick={async () => {
                    await softDelete(db, 'symptomEntries', x.id);
                    undoToast('Symptom gelöscht.', () => undoDelete(db, 'symptomEntries', x.id));
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section class="sub">
        <div class="sub__head">
          <h3>Selbsthilfe</h3>
          <button class="btn btn--small btn--ghost" onClick={() => openSheet({ type: 'relief', episodeId: id }, { stack: true })}>
            + Maßnahme
          </button>
        </div>
        {relList.length === 0 ? (
          <p class="muted small">Keine Maßnahmen eingetragen.</p>
        ) : (
          <ul class="rows">
            {relList.map((r) => (
              <li key={r.id}>
                <button class="rows__btn" onClick={() => openSheet({ type: 'reliefEdit', id: r.id }, { stack: true })}>
                  <span class="rows__main">
                    {relCat.find((c) => c.id === r.measureId)?.name ?? 'Maßnahme'}
                    {r.detail ? ` · ${r.detail}` : ''}
                    {r.time ? <span class="muted small"> · {r.time}</span> : null}
                  </span>
                  <span class="muted small">{r.rating === null ? 'Geholfen?' : RELIEF_RATINGS[r.rating]}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AutoText label="Notizen" multiline value={ep.notes ?? ''} onSave={(v) => updateEpisode(id, { notes: v })} />

      <Disclosure label="Angaben ändern oder löschen" testId="episode-more">
        <TensionToggle kind={ep.kind} onChange={(k) => set({ kind: k })} />
        <WhenPicker label="Beginn" value={{ date: ep.startDate, partOfDay: ep.startPart }} onChange={(w) => set({ startDate: w.date, startPart: w.partOfDay })} />
        {ep.endDate ? (
          <>
            <WhenPicker label="Ende" value={{ date: ep.endDate, partOfDay: ep.endPart }} onChange={(w) => set({ endDate: w.date, endPart: w.partOfDay })} />
            <button class="link" onClick={() => set({ endDate: null, endPart: null })}>
              Läuft doch noch
            </button>
          </>
        ) : (
          <button class="btn btn--ghost" onClick={() => openSheet({ type: 'endEpisode', episodeId: id }, { stack: true })}>
            Ist vorbei – Ende eintragen
          </button>
        )}
        <button
          class="btn btn--ghost btn--danger-text"
          onClick={async () => {
            const undo = await softDeleteEpisode(id);
            closeAllSheets();
            undoToast(`${KIND_LABEL[ep.kind]} gelöscht.`, undo);
          }}
        >
          Episode löschen
        </button>
      </Disclosure>
    </Sheet>
  );
}

// ---------- Medikament (Katalog) ----------

function MedSheet({ id }: { id: string | null }) {
  const existing = useLive(async () => (id ? medications().get(id) : undefined), [id], undefined as Medication | undefined);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MedCategory>('simple');
  const [dose, setDose] = useState('');
  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setCategory(existing.category);
      setDose(existing.usualDose);
    }
  }, [existing?.id]);
  async function save() {
    await saveMedication({ id: id ?? undefined, name: name.trim(), category, usualDose: dose.trim() });
    closeSheet();
  }
  return (
    <Sheet
      title={id ? 'Medikament bearbeiten' : 'Medikament hinzufügen'}
      onClose={closeSheet}
      testId="sheet-med"
      footer={
        <button class="btn btn--wide" disabled={!name.trim()} onClick={save} data-testid="save-med">
          Speichern
        </button>
      }
    >
      <label class="field">
        <span>Name</span>
        <input class="input" value={name} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} data-testid="med-name" />
      </label>
      <div class="field-group">
        <p class="field-label">Art (wichtig für den Hinweis zur Einnahme-Häufigkeit)</p>
        <Chips label="Art" options={CATEGORY_OPTIONS} value={category} onChange={(c) => c && setCategory(c)} />
      </div>
      <label class="field">
        <span>Deine übliche Dosis (so wie verordnet)</span>
        <input class="input" value={dose} placeholder="z. B. 500 mg" onInput={(e) => setDose((e.currentTarget as HTMLInputElement).value)} />
      </label>
      <p class="muted small">Die App schlägt keine Dosierungen vor – sie übernimmt nur, was du hier einträgst.</p>
      {existing && (
        <button
          class="btn btn--ghost"
          onClick={async () => {
            await saveMedication({ id: existing.id, name: existing.name, hidden: !existing.hidden });
            closeSheet();
          }}
        >
          {existing.hidden ? 'Wieder anzeigen' : 'Ausblenden (alte Einträge bleiben)'}
        </button>
      )}
    </Sheet>
  );
}

// ---------- Schlaf bearbeiten ----------

/** ISO-Zeitpunkt ↔ Datum + Uhrzeit (lokal) */
const toDT = (iso: string | null): DateTime => {
  if (!iso) return { date: '', time: '' };
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
};
const fromDT = (v: DateTime): string | null => {
  if (!v.date || !v.time) return null;
  const [y, m, d] = v.date.split('-').map(Number);
  const [h, mi] = v.time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi).toISOString();
};

function SleepSheet({ id }: { id: string }) {
  const entry = useLive(() => sleepTable().get(id), [id], undefined as SleepEntry | undefined);
  if (!entry) return null;
  const minutes = entry.bedtime && entry.wakeTime ? sleepMinutes(entry.bedtime, entry.wakeTime) : null;
  return (
    <Sheet title="Schlaf" onClose={closeSheet} testId="sheet-sleep">
      <p class="muted small">Kalenderdatum und Uhrzeit, so wie auf der Uhr. Änderungen werden sofort gespeichert.</p>
      <SleepTime label="Ins Bett" value={toDT(entry.bedtime)} onChange={(v) => updateSleep(id, { bedtime: fromDT(v) })} />
      <SleepTime label="Aufgewacht" value={toDT(entry.wakeTime)} onChange={(v) => updateSleep(id, { wakeTime: fromDT(v) })} />
      {minutes !== null &&
        (minutes > 0 ? (
          <p class="summary">
            <span>
              <span class="muted">Schlafdauer</span> {formatDuration(minutes)}
            </span>
          </p>
        ) : (
          <p class="error">Aufwachen liegt vor dem Zubettgehen – bitte Datum prüfen.</p>
        ))}
      <button
        class="btn btn--ghost btn--danger-text"
        onClick={async () => {
          await softDelete(db, 'sleep', id);
          closeSheet();
          undoToast('Schlaf-Eintrag gelöscht.', () => undoDelete(db, 'sleep', id));
        }}
      >
        Eintrag löschen
      </button>
    </Sheet>
  );
}

function SleepTime({ label, value, onChange }: { label: string; value: DateTime; onChange: (v: DateTime) => void }) {
  return (
    <fieldset class="when">
      <legend>{label}</legend>
      <div class="when__row">
        <input type="date" class="input" aria-label={`${label}: Datum`} value={value.date} onChange={(e) => onChange({ ...value, date: (e.currentTarget as HTMLInputElement).value })} />
        <input type="time" class="input" aria-label={`${label}: Uhrzeit`} value={value.time} onChange={(e) => onChange({ ...value, time: (e.currentTarget as HTMLInputElement).value })} />
      </div>
    </fieldset>
  );
}

// ---------- Fragen ----------

function AskModeSheet() {
  return (
    <Sheet
      title="In den Migräne-Modus wechseln?"
      onClose={closeSheet}
      footer={
        <>
          <button class="btn btn--ghost" onClick={closeSheet}>
            Nein, danke
          </button>
          <button
            class="btn"
            data-testid="ask-mode-yes"
            onClick={async () => {
              closeAllSheets();
              await setMigraineMode(true);
            }}
          >
            Ja, wechseln
          </button>
        </>
      }
    >
      <p>Die dunkle, ruhige Ansicht zeigt nur noch das Nötigste. Du kannst jederzeit zurück.</p>
    </Sheet>
  );
}

function ExitMigraineSheet({ episodeId }: { episodeId: string }) {
  async function exit(end: boolean) {
    if (end) {
      const s = stampCurrent();
      await endEpisode(episodeId, s.date, s.partOfDay);
    }
    closeAllSheets();
    await setMigraineMode(false);
  }
  return (
    <Sheet
      title="Ist die Migräne vorbei?"
      onClose={closeSheet}
      footer={
        <>
          <button class="btn btn--ghost" onClick={() => exit(false)} data-testid="exit-keep">
            Nein, läuft noch
          </button>
          <button class="btn" onClick={() => exit(true)} data-testid="exit-end">
            Ja, vorbei
          </button>
        </>
      }
    >
      <p class="muted">Du kannst das Ende später im Journal noch genauer eintragen.</p>
    </Sheet>
  );
}

