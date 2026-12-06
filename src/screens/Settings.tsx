import { Download, FileSpreadsheet, History, Trash2, Upload } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import Dexie from 'dexie';
import { APP, DB_NAME } from '../config/app';
import { Dialog } from '../components/Dialog';
import { PageHeader } from '../components/PageHeader';
import { db } from '../db/db';
import { buildBackup, buildCsvZip, BackupError, importBackup, parseBackup, restoreSnapshot, type BackupFile } from '../db/backup';
import { countRows, entriesLabel, listSnapshots } from '../db/snapshots';
import type { Snapshot } from '../db/types';
import { downloadBlob } from '../lib/download';
import { toIsoDate } from '../lib/day';
import { initApp, persisted, requestPersistence, settings, updateSetting } from '../state/app';
import { showToast } from '../state/toast';
import { canUseDeviceUnlock, hashCode, newRecoveryCode, registerDeviceUnlock, verifyDeviceUnlock } from '../lib/webauthn';
import { openSheet } from '../state/sheets';
import { useLive } from '../data/live';
import { listMedications } from '../data/repo';
import { CATEGORY_LABEL, type Medication } from '../domain/meds';

const DT = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const fmtBytes = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);

type Pending =
  | { kind: 'import'; backup: BackupFile; text: string }
  | { kind: 'restore'; snap: Snapshot }
  | { kind: 'wipe1' }
  | { kind: 'wipe2' }
  | null;

export function SettingsScreen() {
  const [snaps, setSnaps] = useState<Snapshot[]>([]);
  const [usage, setUsage] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [wipeText, setWipeText] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    setSnaps(await listSnapshots(db));
    const est = await navigator.storage?.estimate?.().catch(() => null);
    setUsage(est?.usage != null ? fmtBytes(est.usage) : null);
  };
  useEffect(() => {
    void refresh();
  }, []);

  const stamp = () => toIsoDate(new Date());

  async function exportJson() {
    const backup = await buildBackup(db);
    downloadBlob(JSON.stringify(backup, null, 2), `${APP.name}-sicherung-${stamp()}.json`, 'application/json');
    showToast('Sicherung gespeichert (Ordner „Downloads“).');
  }

  async function exportCsv() {
    const zip = buildCsvZip(await buildBackup(db));
    downloadBlob(zip as Uint8Array<ArrayBuffer>, `${APP.name}-tabellen-${stamp()}.zip`, 'application/zip');
    showToast('CSV-Tabellen als ZIP gespeichert.');
  }

  async function onFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const text = await file.text();
    try {
      setPending({ kind: 'import', backup: parseBackup(text), text });
    } catch (err) {
      showToast(err instanceof BackupError ? err.message : 'Die Datei konnte nicht gelesen werden.', { ms: 6000 });
    }
  }

  async function run(fn: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await fn();
      await initApp();
      await refresh();
      showToast(done);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Das hat nicht geklappt.', { ms: 6000 });
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  async function wipeAll() {
    setBusy(true);
    db.close();
    await Dexie.delete(DB_NAME);
    try {
      localStorage.clear();
    } catch {
      /* ignorieren */
    }
    location.hash = '';
    location.reload();
  }

  return (
    <div class="page">
      <PageHeader title="Einstellungen" />

      <section class="card">
        <h2 class="card__title">Tagesbeginn</h2>
        <p class="muted small">
          Normalerweise endet dein Tag mit „Ich gehe schlafen“. Hast du das nicht angetippt, zählt bis zu dieser
          Uhrzeit alles noch zum Vortag.
        </p>
        <label class="field">
          <span>Sonst beginnt der neue Tag um</span>
          <select
            value={settings.value.dayStartHour}
            onChange={(e) => updateSetting('dayStartHour', Number((e.currentTarget as HTMLSelectElement).value))}
            data-testid="day-start"
          >
            {[0, 1, 2, 3, 4, 5, 6].map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}:00 Uhr
              </option>
            ))}
          </select>
        </label>
      </section>

      <LockSettingsCard />

      <section class="card">
        <h2 class="card__title">Listen & Prophylaxe</h2>
        <div class="btn-stack">
          <button class="btn btn--ghost" onClick={() => openSheet({ type: 'prophylaxis' })} data-testid="settings-prophylaxis">
            Prophylaxe & Rezept
          </button>
          <button class="btn btn--ghost" onClick={() => openSheet({ type: 'catalog', table: 'symptoms' })}>
            Symptome bearbeiten
          </button>
          <button class="btn btn--ghost" onClick={() => openSheet({ type: 'catalog', table: 'reliefMeasures' })}>
            Selbsthilfe bearbeiten
          </button>
        </div>
      </section>

      <MedicationSettings />

      <AffirmationSettings />

      <section class="card">
        <h2 class="card__title">Deine Daten</h2>
        <p class="muted small">
          Alles liegt nur auf diesem Gerät. Eine Sicherung ist deine einzige Kopie – speichere sie ab und zu an einem
          zweiten Ort.
        </p>
        <div class="btn-stack">
          <button class="btn" onClick={exportJson} data-testid="export-json">
            <Download size={18} strokeWidth={1.6} /> Sicherung exportieren (JSON)
          </button>
          <button class="btn btn--ghost" onClick={exportCsv} data-testid="export-csv">
            <FileSpreadsheet size={18} strokeWidth={1.6} /> Tabellen exportieren (CSV)
          </button>
          <button class="btn btn--ghost" onClick={() => fileRef.current?.click()}>
            <Upload size={18} strokeWidth={1.6} /> Sicherung importieren
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} data-testid="import-file" />
        </div>
      </section>

      <section class="card">
        <h2 class="card__title">
          <History size={18} strokeWidth={1.6} /> Schnappschüsse
        </h2>
        <p class="muted small">
          Vor jedem Import, jeder Wiederherstellung und jedem Datenbank-Update legt die App automatisch einen
          Schnappschuss an. Die letzten fünf bleiben erhalten.
        </p>
        {snaps.length === 0 ? (
          <p class="muted small" data-testid="no-snapshots">
            Noch keine Schnappschüsse.
          </p>
        ) : (
          <ul class="snap-list" data-testid="snapshots">
            {snaps.map((s) => (
              <li key={s.id}>
                <div>
                  <strong>{DT.format(new Date(s.createdAt))}</strong>
                  <span class="muted small">
                    {s.reason.replace('Automatisch ', '')} · {entriesLabel(countRows(s.tables))}
                  </span>
                </div>
                <button class="btn btn--small btn--ghost" onClick={() => setPending({ kind: 'restore', snap: s })}>
                  Wiederherstellen
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section class="card">
        <h2 class="card__title">Speicher</h2>
        <dl class="facts">
          <div>
            <dt>Dauerhaft gespeichert</dt>
            <dd data-testid="persisted">
              {persisted.value === true ? 'Ja' : persisted.value === false ? 'Noch nicht bestätigt' : 'Unbekannt'}
            </dd>
          </div>
          {usage && (
            <div>
              <dt>Belegt</dt>
              <dd>{usage}</dd>
            </div>
          )}
        </dl>
        {persisted.value !== true && (
          <>
            <p class="muted small">
              Chrome bestätigt das meist automatisch, sobald die App auf dem Startbildschirm installiert ist.
            </p>
            <button class="btn btn--small btn--ghost" onClick={async () => (persisted.value = await requestPersistence())}>
              Erneut anfragen
            </button>
          </>
        )}
      </section>

      <section class="card card--danger">
        <h2 class="card__title">Alle Daten löschen</h2>
        <p class="muted small">Entfernt sämtliche Einträge, Einstellungen und Schnappschüsse von diesem Gerät.</p>
        <button class="btn btn--danger" onClick={() => setPending({ kind: 'wipe1' })} data-testid="wipe">
          <Trash2 size={18} strokeWidth={1.6} /> Daten komplett löschen
        </button>
      </section>

      <p class="about">
        {APP.name} · Version {__APP_VERSION__} ({__BUILD_DATE__})
        <br />
        Keine Werbung, keine Analyse, keine Übertragung deiner Daten.
      </p>

      {pending?.kind === 'import' && (
        <Dialog
          title="Sicherung importieren?"
          onClose={() => setPending(null)}
          actions={
            <>
              <button class="btn btn--ghost" onClick={() => setPending(null)}>
                Abbrechen
              </button>
              <button
                class="btn"
                disabled={busy}
                data-testid="confirm-import"
                onClick={() => run(() => importBackup(db, pending.text).then(() => {}), 'Sicherung importiert.')}
              >
                Importieren
              </button>
            </>
          }
        >
          <p>
            Sicherung vom {DT.format(new Date(pending.backup.exportedAt))} mit {entriesLabel(countRows(pending.backup.tables))}.
          </p>
          <p class="muted small">
            Die aktuellen Daten werden dadurch ersetzt. Vorher legt die App automatisch einen Schnappschuss an, den du
            wiederherstellen kannst.
          </p>
        </Dialog>
      )}

      {pending?.kind === 'restore' && (
        <Dialog
          title="Schnappschuss wiederherstellen?"
          onClose={() => setPending(null)}
          actions={
            <>
              <button class="btn btn--ghost" onClick={() => setPending(null)}>
                Abbrechen
              </button>
              <button
                class="btn"
                disabled={busy}
                onClick={() => run(() => restoreSnapshot(db, pending.snap), 'Schnappschuss wiederhergestellt.')}
              >
                Wiederherstellen
              </button>
            </>
          }
        >
          <p>Stand vom {DT.format(new Date(pending.snap.createdAt))}.</p>
          <p class="muted small">Der aktuelle Stand wird vorher ebenfalls als Schnappschuss gesichert.</p>
        </Dialog>
      )}

      {pending?.kind === 'wipe1' && (
        <Dialog
          title="Wirklich alles löschen?"
          onClose={() => setPending(null)}
          actions={
            <>
              <button class="btn btn--ghost" onClick={() => setPending(null)}>
                Abbrechen
              </button>
              <button
                class="btn btn--danger"
                data-testid="wipe-next"
                onClick={() => {
                  setWipeText('');
                  setPending({ kind: 'wipe2' });
                }}
              >
                Weiter
              </button>
            </>
          }
        >
          <p>Das lässt sich nicht rückgängig machen. Auch die Schnappschüsse werden gelöscht.</p>
          <button class="link" onClick={exportJson}>
            Vorher eine Sicherung herunterladen
          </button>
        </Dialog>
      )}

      {pending?.kind === 'wipe2' && (
        <Dialog
          title="Letzte Bestätigung"
          onClose={() => setPending(null)}
          actions={
            <>
              <button class="btn btn--ghost" onClick={() => setPending(null)}>
                Abbrechen
              </button>
              <button
                class="btn btn--danger"
                disabled={wipeText.trim().toUpperCase() !== 'LÖSCHEN' || busy}
                data-testid="wipe-final"
                onClick={wipeAll}
              >
                Endgültig löschen
              </button>
            </>
          }
        >
          <label class="field">
            <span>
              Tippe <strong>LÖSCHEN</strong> ein:
            </span>
            <input
              type="text"
              autoComplete="off"
              value={wipeText}
              onInput={(e) => setWipeText((e.currentTarget as HTMLInputElement).value)}
              data-testid="wipe-input"
            />
          </label>
        </Dialog>
      )}
    </div>
  );
}

function MedicationSettings() {
  const meds = useLive(() => listMedications(db, true), [], [] as Medication[]);
  return (
    <section class="card">
      <div class="sub__head">
        <h2 class="card__title">Medikamente</h2>
        <button class="btn btn--small btn--ghost" onClick={() => openSheet({ type: 'med', id: null })} data-testid="add-med">
          + Hinzufügen
        </button>
      </div>
      <p class="muted small">Deine Liste – frei änderbar. Die Art bestimmt nur den Hinweis zur Einnahme-Häufigkeit.</p>
      <ul class="rows">
        {meds.map((m) => (
          <li key={m.id} class={m.hidden ? 'is-hidden' : ''}>
            <button class="rows__btn" onClick={() => openSheet({ type: 'med', id: m.id })}>
              <span class="rows__main">
                {m.name}
                {m.usualDose ? ` · ${m.usualDose}` : ''}
              </span>
              <span class="muted small">
                {CATEGORY_LABEL[m.category]}
                {m.hidden ? ' · ausgeblendet' : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AffirmationSettings() {
  const s = settings.value;
  const [draft, setDraft] = useState('');
  const add = async () => {
    const t = draft.trim();
    if (!t) return;
    await updateSetting('ownAffirmations', [...s.ownAffirmations, t]);
    setDraft('');
  };
  return (
    <section class="card">
      <h2 class="card__title">Affirmationen</h2>
      <p class="muted small">Ein ruhiger Satz auf der Startseite, jeden Tag ein anderer. Antippen zeigt einen weiteren.</p>
      <label class="switch">
        <input type="checkbox" checked={s.affirmationsOn} onChange={(e) => updateSetting('affirmationsOn', (e.currentTarget as HTMLInputElement).checked)} data-testid="aff-on" />
        <span>Auf der Startseite zeigen</span>
      </label>
      <label class="switch">
        <input
          type="checkbox"
          checked={s.onlyOwnAffirmations}
          disabled={!s.ownAffirmations.length}
          onChange={(e) => updateSetting('onlyOwnAffirmations', (e.currentTarget as HTMLInputElement).checked)}
        />
        <span>Nur meine eigenen Sätze</span>
      </label>
      <div class="add-row">
        <input
          class="input"
          value={draft}
          placeholder="Eigener Satz, z. B. „Ich darf heute langsam sein.“"
          onInput={(e) => setDraft((e.currentTarget as HTMLInputElement).value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          data-testid="aff-input"
        />
        <button class="btn btn--small" onClick={add} disabled={!draft.trim()} data-testid="aff-add">
          Hinzufügen
        </button>
      </div>
      {s.ownAffirmations.length > 0 && (
        <ul class="rows">
          {s.ownAffirmations.map((a, i) => (
            <li key={i}>
              <span class="rows__main">{a}</span>
              <button
                class="icon-btn small"
                aria-label={`„${a}“ entfernen`}
                onClick={() => updateSetting('ownAffirmations', s.ownAffirmations.filter((_, k) => k !== i))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LockSettingsCard() {
  const lock = settings.value.lock;
  const [available, setAvailable] = useState<boolean | null>(null);
  const [newCode, setNewCode] = useState<string | null>(null);
  useEffect(() => {
    void canUseDeviceUnlock().then(setAvailable);
  }, []);

  async function enable() {
    try {
      const credentialId = await registerDeviceUnlock(APP.name);
      const code = newRecoveryCode();
      await updateSetting('lock', { credentialId, recoveryHash: await hashCode(code), afterMinutes: 1 });
      setNewCode(code);
    } catch {
      showToast('Die Sperre wurde nicht eingerichtet.');
    }
  }
  async function disable() {
    if (!lock) return;
    if (await verifyDeviceUnlock(lock.credentialId)) {
      await updateSetting('lock', null);
      showToast('App-Sperre ausgeschaltet.');
    } else showToast('Zum Ausschalten bitte mit Fingerabdruck bestätigen.');
  }

  return (
    <section class="card">
      <h2 class="card__title">App-Sperre</h2>
      <p class="muted small">
        Beim Öffnen fragt die App nach deinem Fingerabdruck (oder der Bildschirm-PIN deines Handys). Das schützt vor Blicken,
        wenn jemand dein entsperrtes Handy in der Hand hat.
      </p>
      {!lock ? (
        available === false ? (
          <p class="small">Auf diesem Gerät/Browser ist keine Entsperrung per Fingerabdruck verfügbar.</p>
        ) : (
          <button class="btn" onClick={enable} disabled={available === null} data-testid="lock-enable">
            Mit Fingerabdruck sperren
          </button>
        )
      ) : (
        <>
          <label class="field">
            <span>Wieder sperren, wenn die App im Hintergrund war</span>
            <select
              class="input"
              value={lock.afterMinutes}
              onChange={(e) => updateSetting('lock', { ...lock, afterMinutes: Number((e.currentTarget as HTMLSelectElement).value) })}
              data-testid="lock-after"
            >
              <option value={0}>sofort</option>
              <option value={1}>nach 1 Minute</option>
              <option value={5}>nach 5 Minuten</option>
              <option value={15}>nach 15 Minuten</option>
            </select>
          </label>
          <button class="btn btn--ghost" onClick={disable} data-testid="lock-disable">
            App-Sperre ausschalten
          </button>
        </>
      )}
      {newCode && (
        <Dialog
          title="Dein Wiederherstellungscode"
          onClose={() => setNewCode(null)}
          actions={
            <button class="btn" onClick={() => setNewCode(null)} data-testid="code-done">
              Habe ich notiert
            </button>
          }
        >
          <p>Falls der Fingerabdruck einmal nicht funktioniert, kommst du mit diesem Code wieder in die App:</p>
          <p class="code-box" data-testid="recovery-code">{newCode}</p>
          <p class="muted small">Schreib ihn auf oder speichere ihn im Passwort-Manager. Er wird nur dieses eine Mal angezeigt.</p>
        </Dialog>
      )}
    </section>
  );
}
