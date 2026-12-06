import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { ChevronDown } from 'lucide-preact';

/** Aufklappbarer Bereich (eigener Knopf statt <details>, verhält sich auf allen Android-Versionen gleich). */
export function Disclosure({ label, children, testId }: { label: string; children: ComponentChildren; testId?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div class={'more' + (open ? ' is-open' : '')}>
      <button type="button" class="more__toggle" aria-expanded={open} onClick={() => setOpen(!open)} data-testid={testId}>
        <span>{label}</span>
        <ChevronDown size={18} strokeWidth={1.6} />
      </button>
      {open && <div class="more__body">{children}</div>}
    </div>
  );
}
