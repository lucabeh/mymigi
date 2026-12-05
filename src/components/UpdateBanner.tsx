import { RefreshCw } from 'lucide-preact';
import { applyUpdate, updateAvailable } from '../state/pwa';

export function UpdateBanner() {
  if (!updateAvailable.value) return null;
  return (
    <div class="update" role="status">
      <span>Neue Version verfügbar. Deine Eingaben sind bereits gespeichert.</span>
      <button class="btn btn--small" onClick={applyUpdate}>
        <RefreshCw size={16} strokeWidth={1.7} /> Jetzt laden
      </button>
    </div>
  );
}
