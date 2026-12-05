import { intensityBand, intensityLabel } from '../domain/episodes';

/** Schnell antippbare Skala 0–10. */
export function PainScale({ value, onChange, large }: { value: number | null; onChange: (n: number) => void; large?: boolean }) {
  return (
    <div class={'scale' + (large ? ' scale--large' : '')}>
      <div class="scale__row" role="radiogroup" aria-label="Schmerzstärke 0 bis 10">
        {Array.from({ length: 11 }, (_, n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} – ${intensityLabel(n)}`}
            class={`scale__btn band-${intensityBand(n)}` + (value === n ? ' is-on' : '')}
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
      <p class="scale__value" aria-live="polite">
        {value === null ? 'Tippe eine Zahl an' : `${value} · ${intensityLabel(value)}`}
      </p>
    </div>
  );
}
