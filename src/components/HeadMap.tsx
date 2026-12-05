import { useState } from 'preact/hooks';
import { REGIONS, locationSummary, regionLabel, type HeadView } from '../domain/head';

type Shape = { cx: number; cy: number; rx: number; ry: number; rot?: number };

/** Antippbare Flächen. Bildschirm-links = ihre linke Seite (vorne wie im Spiegel, hinten von hinten gesehen). */
const SHAPES: Record<HeadView, Record<string, Shape>> = {
  front: {
    top: { cx: 120, cy: 46, rx: 46, ry: 19 },
    forehead_l: { cx: 92, cy: 77, rx: 19, ry: 13 },
    forehead_c: { cx: 120, cy: 74, rx: 12, ry: 13 },
    forehead_r: { cx: 148, cy: 77, rx: 19, ry: 13 },
    temple_l: { cx: 64, cy: 102, rx: 12, ry: 21 },
    temple_r: { cx: 176, cy: 102, rx: 12, ry: 21 },
    eye_l: { cx: 96, cy: 110, rx: 17, ry: 11 },
    eye_r: { cx: 144, cy: 110, rx: 17, ry: 11 },
    jaw_l: { cx: 82, cy: 160, rx: 15, ry: 22, rot: -28 },
    jaw_r: { cx: 158, cy: 160, rx: 15, ry: 22, rot: 28 },
  },
  back: {
    top: { cx: 120, cy: 46, rx: 46, ry: 19 },
    occiput_l: { cx: 97, cy: 126, rx: 23, ry: 28 },
    occiput_r: { cx: 143, cy: 126, rx: 23, ry: 28 },
    neck_l: { cx: 109, cy: 210, rx: 11, ry: 19 },
    neck_r: { cx: 131, cy: 210, rx: 11, ry: 19 },
    shoulder_l: { cx: 56, cy: 246, rx: 38, ry: 15, rot: 14 },
    shoulder_r: { cx: 184, cy: 246, rx: 38, ry: 15, rot: -14 },
  },
};

const HEAD =
  'M120 26 C161 26 184 58 184 100 C184 129 178 151 166 167 C154 183 138 193 120 193 C102 193 86 183 74 167 C62 151 56 129 56 100 C56 58 79 26 120 26 Z';
const BODY =
  'M100 186 L98 218 C86 227 50 230 30 246 C18 256 14 272 14 292 M140 186 L142 218 C154 227 190 230 210 246 C222 256 226 272 226 292';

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

      <svg viewBox="0 0 240 292" class="headmap__svg" role="group" aria-label={view === 'front' ? 'Kopf von vorne, wie im Spiegel' : 'Kopf von hinten'}>
        <defs>
          <radialGradient id="skin" cx="50%" cy="38%" r="70%">
            <stop offset="0" stop-color="var(--hm-skin-1)" />
            <stop offset="1" stop-color="var(--hm-skin-2)" />
          </radialGradient>
        </defs>
        <path d={BODY} class="hm-line" fill="none" />
        <ellipse cx="55" cy="110" rx="7" ry="15" class="hm-ear" />
        <ellipse cx="185" cy="110" rx="7" ry="15" class="hm-ear" />
        <path d={HEAD} fill="url(#skin)" class="hm-line" />
        {view === 'front' ? (
          <g class="hm-face" aria-hidden="true">
            {/* ruhige, geschlossene Augen – bewusst kein Mund, kein Gesichtsausdruck */}
            <path d="M84 111 Q96 117 108 111" />
            <path d="M132 111 Q144 117 156 111" />
            <path d="M120 116 L117 140 Q120 143 124 141" />
          </g>
        ) : (
          <g class="hm-face" aria-hidden="true">
            <path d="M74 80 Q120 60 166 80" />
            <path d="M120 150 L120 186" />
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
