import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { X } from 'lucide-preact';

interface Props {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
  footer?: ComponentChildren;
  testId?: string;
}

/** Eingabebereich, der von unten hereinkommt (natives <dialog>). */
export function Sheet({ title, onClose, children, footer, testId }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    d.addEventListener('cancel', onCancel);
    return () => d.removeEventListener('cancel', onCancel);
  }, []);
  return (
    <dialog
      ref={ref}
      class="sheet"
      aria-label={title}
      data-testid={testId}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // Tipp auf den abgedunkelten Bereich schließt
      }}
    >
      <div class="sheet__inner">
        <header class="sheet__head">
          <h2>{title}</h2>
          <button class="icon-btn" aria-label="Schließen" onClick={onClose}>
            <X size={22} strokeWidth={1.6} />
          </button>
        </header>
        <div class="sheet__body">{children}</div>
        {footer && <footer class="sheet__foot">{footer}</footer>}
      </div>
    </dialog>
  );
}
