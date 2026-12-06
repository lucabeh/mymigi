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
  testId?: string;
}

/** Weicher Schieberegler 0–10 mit Farbverlauf – antippen oder ziehen. */
export function Slider({ value, onChange, label, low, high, word, gradient, testId }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const fromX = (x: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.max(0, Math.min(10, Math.round(((x - r.left) / r.width) * 10)));
  };
  const pct = value === null ? null : 4 + (value / 10) * 92; // Knopf bleibt innerhalb der Spur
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
          const v = value ?? 5;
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

export const GRADIENTS = {
  mood: 'linear-gradient(90deg, #d9a3a8, #e8c6bd 35%, #ece2cc 60%, #cfdcc6 85%, #a9c0a3)',
  energy: 'linear-gradient(90deg, #dcd6e6, #d9c8e3 30%, #ecd0d5 60%, #f2dcc3 85%, #ecc9a0)',
  stress: 'linear-gradient(90deg, #b9cdb4, #d7e0cc 30%, #ece2cc 55%, #e8c3bf 80%, #c9939b)',
};
