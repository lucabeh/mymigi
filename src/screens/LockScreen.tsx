import { Fingerprint } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { APP } from '../config/app';
import { hashCode, verifyDeviceUnlock } from '../lib/webauthn';
import { settings, updateSetting } from '../state/app';
import { locked } from '../state/lock';

/** Sperrbildschirm – zeigt keinerlei Daten. */
export function LockScreen() {
  const lock = settings.value.lock!;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);

  async function unlock() {
    setBusy(true);
    const ok = await verifyDeviceUnlock(lock.credentialId);
    setBusy(false);
    if (ok) locked.value = false;
    else setFailed(true);
  }
  useEffect(() => {
    void unlock(); // direkt beim Öffnen fragen
  }, []);

  async function useCode() {
    if ((await hashCode(code)) === lock.recoveryHash) {
      await updateSetting('lock', null); // Sperre aufheben – kann in den Einstellungen neu eingerichtet werden
      locked.value = false;
    } else setCodeError(true);
  }

  return (
    <div class="lock" data-testid="lock-screen">
      <p class="lock__name">{APP.name}</p>
      <button class="round round--big" onClick={unlock} disabled={busy} data-testid="unlock">
        <Fingerprint size={34} strokeWidth={1.3} />
        <span>{busy ? 'Einen Moment …' : 'Entsperren'}</span>
      </button>
      {failed && !busy && <p class="muted small">Nicht geklappt – tippe nochmal auf Entsperren.</p>}
      {!recovery ? (
        <button class="soft-btn" onClick={() => setRecovery(true)}>
          Wiederherstellungscode verwenden
        </button>
      ) : (
        <div class="lock__recovery">
          <input class="input" value={code} placeholder="XXXX-XXXX-XXXX" autoCapitalize="characters" onInput={(e) => { setCode((e.currentTarget as HTMLInputElement).value); setCodeError(false); }} data-testid="recovery-input" />
          <button class="btn" onClick={useCode} disabled={!code.trim()} data-testid="recovery-submit">
            Sperre aufheben
          </button>
          {codeError && <p class="error">Der Code stimmt nicht.</p>}
        </div>
      )}
    </div>
  );
}
