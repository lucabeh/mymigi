import { useRef } from 'preact/hooks';

interface Props {
  value: number | null;
  onChange: (n: number) => void;
  label: string;
  low: string;
  high: string;
  /** Text zum aktuellen Wert */
  word: (n: number) => string;
  /** CSS-Verlauf der Spur */
  gradient: string;
  /** Anzeige umdrehen (z. B. Stress: links = sehr gestresst), gespeicherter Wert bleibt gleich */
  invert?: boolean;
  testId?: string;
}

/** Weicher Schieberegler 0–10 mit Farbverlauf – antippen oder ziehen. */
export function Slider({ value, onChange: setValue, label, low, high, word, gradient, invert, testId }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  // Position auf dem Regler (0 = links) ↔ gespeicherter Wert
  const toPos = (v: number) => (invert ? 10 - v : v);
  const onChange = (pos: number) => setValue(invert ? 10 - pos : pos);
  const fromX = (x: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.max(0, Math.min(10, Math.round(((x - r.left) / r.width) * 10)));
  };
  const pct = value === null ? null : 4 + (toPos(value) / 10) * 92; // Knopf bleibt innerhalb der Spur
  return (
    <div class="slider" data-testid={testId}>
      <div class="slider__head">
        <span class="slider__label">{label}</span>
        <span class="slider__word">{value === null ? <span class="muted">nicht angegeben</span> : word(value)}</span>
      </div>
      <div
        ref={bar}
        class="slider__bar"
        style={{ '--grad': gradient }}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value === null ? 'nicht angegeben' : `${value} – ${word(value)}`}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          onChange(fromX(e.clientX));
        }}
        onPointerMove={(e) => e.buttons && onChange(fromX(e.clientX))}
        onKeyDown={(e) => {
          const v = value === null ? 5 : toPos(value);
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onChange(Math.min(10, v + 1));
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onChange(Math.max(0, v - 1));
          else return;
          e.preventDefault();
        }}
      >
        <div class={'slider__track' + (value === null ? ' is-empty' : '')} />
        {pct !== null && <div class="slider__knob" style={{ left: `${pct}%` }} />}
      </div>
      <div class="slider__ends" aria-hidden="true">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}

/** Einheitlich: links (ungünstig) Altrosa → rechts (gut) Salbei */
export const GRADIENTS = {
  redToGreen: 'linear-gradient(90deg, #d39ba1, #e8c4bc 30%, #efe2cc 55%, #d3dfc8 80%, #a5bf9f)',
};
