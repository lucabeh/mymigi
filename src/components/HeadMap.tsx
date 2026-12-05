import { useState } from 'preact/hooks';
import { REGIONS, locationSummary, regionLabel, type HeadView } from '../domain/head';

type Shape = { cx: number; cy: number; rx: number; ry: number; rot?: number };

/** Antippbare Flächen. Bildschirm-links = ihre linke Seite (vorne wie im Spiegel, hinten von hinten gesehen). */
const SHAPES: Record<HeadView, Record<string, Shape>> = {
  front: {
    top: { cx: 120, cy: 44, rx: 44, ry: 17 },
    forehead_l: { cx: 94, cy: 74, rx: 18, ry: 12 },
    forehead_c: { cx: 120, cy: 70, rx: 11, ry: 13 },
    forehead_r: { cx: 146, cy: 74, rx: 18, ry: 12 },
    temple_l: { cx: 67, cy: 100, rx: 11, ry: 19 },
    temple_r: { cx: 173, cy: 100, rx: 11, ry: 19 },
    eye_l: { cx: 97, cy: 106, rx: 16, ry: 10 },
    eye_r: { cx: 143, cy: 106, rx: 16, ry: 10 },
    jaw_l: { cx: 82, cy: 156, rx: 12, ry: 22, rot: -32 },
    jaw_r: { cx: 158, cy: 156, rx: 12, ry: 22, rot: 32 },
  },
  back: {
    top: { cx: 120, cy: 44, rx: 44, ry: 17 },
    occiput_l: { cx: 99, cy: 132, rx: 21, ry: 24 },
    occiput_r: { cx: 141, cy: 132, rx: 21, ry: 24 },
    neck_l: { cx: 112, cy: 208, rx: 8, ry: 17 },
    neck_r: { cx: 128, cy: 208, rx: 8, ry: 17 },
    shoulder_l: { cx: 68, cy: 253, rx: 30, ry: 11, rot: -17 },
    shoulder_r: { cx: 172, cy: 253, rx: 30, ry: 11, rot: 17 },
  },
};

/** Büste: Hals mit Trapezmuskel, Schultern laufen sanft aus. */
const BUST =
  'M103 182 C104 196 103 210 100 222 C88 232 70 238 50 244 C30 250 18 264 14 296 L226 296 C222 264 210 250 190 244 C170 238 152 232 140 222 C137 210 136 196 137 182 Z';
/** Kopf vorne: schmaler werdender Kiefer, sanftes Kinn. */
const HEAD_FRONT =
  'M120 24 C157 24 180 52 180 94 C180 118 177 136 170 152 C162 170 148 186 133 194 C128 197 124 198 120 198 C116 198 112 197 107 194 C92 186 78 170 70 152 C63 136 60 118 60 94 C60 52 83 24 120 24 Z';
/** Kopf hinten: rund, Haaransatz im Nacken. */
const HEAD_BACK =
  'M120 24 C157 24 180 52 180 96 C180 128 172 156 158 172 C148 183 135 188 120 188 C105 188 92 183 82 172 C68 156 60 128 60 96 C60 52 83 24 120 24 Z';

export function HeadMap({ value, onChange, large }: { value: string[]; onChange: (v: string[]) => void; large?: boolean }) {
  const [view, setView] = useState<HeadView>('front');
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const countIn = (v: HeadView) => value.filter((id) => SHAPES[v][id] && id !== 'top').length;

  return (
    <div class={'headmap' + (large ? ' headmap--large' : '')}>
      <div class="seg" role="tablist" aria-label="Ansicht">
        {(['front', 'back'] as const).map((v) => (
          <button key={v} role="tab" aria-selected={view === v} class={'seg__btn' + (view === v ? ' is-on' : '')} onClick={() => setView(v)}>
            {v === 'front' ? 'Vorne' : 'Hinten'}
            {countIn(v) > 0 && <span class="seg__count">{countIn(v)}</span>}
          </button>
        ))}
      </div>

      <svg viewBox="0 0 240 296" class="headmap__svg" role="group" aria-label={view === 'front' ? 'Kopf von vorne, wie im Spiegel' : 'Kopf von hinten'}>
        <defs>
          <radialGradient id="skin" cx="45%" cy="35%" r="75%">
            <stop offset="0" stop-color="var(--hm-skin-1)" />
            <stop offset="1" stop-color="var(--hm-skin-2)" />
          </radialGradient>
          <linearGradient id="skin2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="var(--hm-skin-2)" />
            <stop offset="1" stop-color="var(--hm-skin-1)" stop-opacity="0.4" />
          </linearGradient>
        </defs>
        <path d={BUST} fill="url(#skin2)" class="hm-line" />
        {view === 'front' && (
          <>
            <path d="M60 98 C52 96 50 108 53 118 C55 126 60 128 63 126" class="hm-ear" />
            <path d="M180 98 C188 96 190 108 187 118 C185 126 180 128 177 126" class="hm-ear" />
          </>
        )}
        {view === 'back' && (
          <>
            <path d="M61 100 C53 98 51 110 54 120 C56 127 60 129 63 127" class="hm-ear" />
            <path d="M179 100 C187 98 189 110 186 120 C184 127 180 129 177 127" class="hm-ear" />
          </>
        )}
        <path d={view === 'front' ? HEAD_FRONT : HEAD_BACK} fill="url(#skin)" class="hm-line" />
        {view === 'front' ? (
          <g class="hm-face" aria-hidden="true">
            {/* ruhig, geschlossene Augen – bewusst ohne Mund und ohne Ausdruck */}
            <path d="M85 107 Q97 113 109 107" />
            <path d="M131 107 Q143 113 155 107" />
            <path d="M120 112 C119 122 117 130 116 136 C118 138 122 138 124 137" />
          </g>
        ) : (
          <g class="hm-face" aria-hidden="true">
            <path d="M96 176 C104 184 136 184 144 176" />
            <path d="M120 226 L120 260" class="hm-spine" />
          </g>
        )}
        {Object.entries(SHAPES[view]).map(([id, s]) => {
          const on = value.includes(id);
          return (
            <ellipse
              key={id}
              cx={s.cx}
              cy={s.cy}
              rx={s.rx}
              ry={s.ry}
              transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined}
              class={'hm-region' + (on ? ' is-on' : '')}
              role="checkbox"
              aria-checked={on}
              aria-label={regionLabel(id)}
              tabIndex={0}
              onClick={() => toggle(id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle(id);
                }
              }}
            />
          );
        })}
        <text x="10" y="22" class="hm-side">L</text>
        <text x="230" y="22" class="hm-side" text-anchor="end">R</text>
      </svg>
      <p class="muted small headmap__hint">
        {view === 'front' ? 'Wie im Spiegel: links ist deine linke Seite.' : 'Von hinten gesehen: links ist deine linke Seite.'}
      </p>

      {value.length > 0 ? (
        <div class="headmap__chosen">
          <p class="small">{locationSummary(value)}</p>
          <div class="chips">
            {REGIONS.filter((r) => value.includes(r.id)).map((r) => (
              <button key={r.id} class="chip is-on" onClick={() => toggle(r.id)} aria-label={`${r.label} entfernen`}>
                {r.label} ×
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p class="muted small headmap__hint">Tippe die Stellen an, an denen es weh tut. Mehrere sind möglich.</p>
      )}
    </div>
  );
}
