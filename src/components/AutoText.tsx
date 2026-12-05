import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * Textfeld, das beim Tippen automatisch speichert (kurz verzögert) –
 * auch wenn die App danach sofort geschlossen wird, geht nichts verloren.
 */
export function AutoText({
  value,
  onSave,
  label,
  multiline,
  placeholder,
}: {
  value: string;
  onSave: (v: string) => void;
  label: string;
  multiline?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState(value);
  const timer = useRef<number>();
  const latest = useRef(value);
  useEffect(() => () => {
    // beim Schließen noch Ausstehendes speichern
    if (timer.current) {
      clearTimeout(timer.current);
      onSave(latest.current);
    }
  }, []);
  const onInput = (e: Event) => {
    const v = (e.currentTarget as HTMLInputElement).value;
    setText(v);
    latest.current = v;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      onSave(v);
    }, 350);
  };
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <label class="field">
      <span>{label}</span>
      <Tag class={'input' + (multiline ? ' textarea' : '')} value={text} placeholder={placeholder} onInput={onInput} />
    </label>
  );
}
