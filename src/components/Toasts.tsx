import { X } from 'lucide-preact';
import { dismissToast, toasts } from '../state/toast';

export function Toasts() {
  return (
    <div class="toasts" role="status" aria-live="polite">
      {toasts.value.map((t) => (
        <div class="toast" key={t.id}>
          <span>{t.text}</span>
          {t.action && (
            <button
              class="toast__action"
              onClick={() => {
                t.action!.run();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button class="toast__close" aria-label="Hinweis schließen" onClick={() => dismissToast(t.id)}>
            <X size={18} strokeWidth={1.6} />
          </button>
        </div>
      ))}
    </div>
  );
}
