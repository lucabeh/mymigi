import type { EpisodeKind } from '../domain/episodes';

/** Standard ist Migräne; optional als „eher Spannungskopfschmerz“ markieren. */
export function TensionToggle({ kind, onChange }: { kind: EpisodeKind; onChange: (k: EpisodeKind) => void }) {
  const on = kind === 'headache';
  return (
    <label class={'check' + (on ? ' is-on' : '')}>
      <input type="checkbox" checked={on} onChange={(e) => onChange((e.currentTarget as HTMLInputElement).checked ? 'headache' : 'migraine')} />
      <span class="check__box" aria-hidden="true" />
      <span>
        Eher Spannungskopfschmerz
        <small class="muted">Wird dann getrennt von Migränetagen gezählt.</small>
      </span>
    </label>
  );
}
