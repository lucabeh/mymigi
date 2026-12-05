import { signal } from '@preact/signals';

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
  ms: number;
}

export const toasts = signal<Toast[]>([]);
let next = 1;

export function showToast(text: string, opts: { action?: Toast['action']; ms?: number } = {}) {
  const t: Toast = { id: next++, text, action: opts.action, ms: opts.ms ?? 4000 };
  toasts.value = [...toasts.value, t].slice(-2); // höchstens zwei gleichzeitig
  setTimeout(() => dismissToast(t.id), t.ms);
  return t.id;
}

export function dismissToast(id: number) {
  toasts.value = toasts.value.filter((t) => t.id !== id);
}
