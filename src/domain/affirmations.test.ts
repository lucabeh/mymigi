import { describe, expect, it } from 'vitest';
import { affirmationFor, DEFAULT_AFFIRMATIONS } from './affirmations';

describe('Affirmationen', () => {
  it('gleicher Tag = gleicher Satz, nächster Tag = anderer Satz', () => {
    const a = affirmationFor(DEFAULT_AFFIRMATIONS, '2026-12-06');
    expect(affirmationFor(DEFAULT_AFFIRMATIONS, '2026-12-06')).toBe(a);
    expect(affirmationFor(DEFAULT_AFFIRMATIONS, '2026-12-07')).not.toBe(a);
  });
  it('blättern und leere Liste', () => {
    expect(affirmationFor(['a', 'b'], '2026-12-06', 1)).not.toBe(affirmationFor(['a', 'b'], '2026-12-06'));
    expect(affirmationFor([], '2026-12-06')).toBeNull();
  });
  it('keine Ausrufe- oder Schuld-Formulierungen', () => {
    for (const s of DEFAULT_AFFIRMATIONS) expect(s).not.toMatch(/!|muss mehr|endlich|\bschuld/i);
  });
});
