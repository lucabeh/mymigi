import { useState } from 'preact/hooks';
import { affirmationFor, DEFAULT_AFFIRMATIONS } from '../domain/affirmations';
import { settings } from '../state/app';
import { currentDay } from '../state/sleep';

export function affirmationList() {
  const s = settings.value;
  return s.onlyOwnAffirmations && s.ownAffirmations.length ? s.ownAffirmations : [...DEFAULT_AFFIRMATIONS, ...s.ownAffirmations];
}

/** Ein ruhiger Satz des Tages; Antippen zeigt einen anderen. */
export function Affirmation() {
  const [offset, setOffset] = useState(0);
  if (!settings.value.affirmationsOn) return null;
  const text = affirmationFor(affirmationList(), currentDay(), offset);
  if (!text) return null;
  return (
    <button class="affirmation" onClick={() => setOffset(offset + 1)} aria-label={`${text} – antippen für einen anderen Satz`} data-testid="affirmation">
      <span class="affirmation__text">{text}</span>
    </button>
  );
}
