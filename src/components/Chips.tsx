interface Props<T extends string | number> {
  options: readonly { value: T; label: string; hint?: string }[];
  value: T | null;
  onChange: (v: T | null) => void;
  label: string;
  allowNone?: boolean;
  size?: 'normal' | 'large';
}

/** Einfachauswahl als antippbare Chips. Erneutes Tippen hebt die Auswahl auf (wenn erlaubt). */
export function Chips<T extends string | number>({ options, value, onChange, label, allowNone, size }: Props<T>) {
  return (
    <div class={'chips' + (size === 'large' ? ' chips--large' : '')} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            class={'chip' + (on ? ' is-on' : '')}
            onClick={() => onChange(on && allowNone ? null : o.value)}
          >
            {o.label}
            {o.hint && <small>{o.hint}</small>}
          </button>
        );
      })}
    </div>
  );
}
