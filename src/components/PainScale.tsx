import { useRef } from 'preact/hooks';
import { intensityLabel } from '../domain/episodes';

/**
 * Schmerz-Strahl 0–10: antippen oder mit dem Finger ziehen.
 * Darunter die Zahlen als zusätzliche Tippflächen.
 */
export function PainScale({ value, onChange, large }: { value: number | null; onChange: (n: number) => void; large?: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  const fromX = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    const n = Math.floor(((clientX - r.left) / r.width) * 11);
    return Math.max(0, Math.min(10, n));
  };
  const pct = value === null ? null : ((value + 0.5) / 11) * 100;
  const pos = pct === null ? null : `${pct}%`;
  return (
    <div class={'scale' + (large ? ' scale--large' : '')}>
      <p class="scale__value" aria-hidden="true">
        {value === null ? (
          <span class="muted">Tippe auf den Strahl</span>
        ) : (
          <>
            <strong>{value}</strong> {intensityLabel(value)}
          </>
        )}
      </p>
      <div
        ref={bar}
        class="bar"
        role="slider"
        tabIndex={0}
        aria-label="Schmerzstärke"
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value === null ? 'nicht gewählt' : `${value} – ${intensityLabel(value)}`}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          onChange(fromX(e.clientX));
        }}
        onPointerMove={(e) => {
          if (e.buttons) onChange(fromX(e.clientX));
        }}
        onKeyDown={(e) => {
          const v = value ?? 0;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onChange(Math.min(10, v + 1));
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onChange(Math.max(0, v - 1));
          else return;
          e.preventDefault();
        }}
      >
        <div class="bar__track" />
        {pos && <div class="bar__fill" style={{ width: pos, '--fill-pct': String(pct) }} />}
        {pos && <div class="bar__knob" style={{ left: pos }} />}
      </div>
      <div class="scale__nums" role="radiogroup" aria-label="Schmerzstärke als Zahl">
        {Array.from({ length: 11 }, (_, n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} – ${intensityLabel(n)}`}
            class={'scale__num' + (value === n ? ' is-on' : '')}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div class="scale__legend" aria-hidden="true">
        <span>keine</span>
        <span>leicht</span>
        <span>mittel</span>
        <span>stark</span>
        <span>sehr stark</span>
      </div>
    </div>
  );
}
