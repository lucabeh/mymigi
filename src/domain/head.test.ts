import { describe, expect, it } from 'vitest';
import { locationSummary, sidedness } from './head';

describe('Kopfkarte', () => {
  it('leitet die Seite aus der Auswahl ab', () => {
    expect(sidedness([])).toBeNull();
    expect(sidedness(['temple_r', 'neck_r'])).toBe('rechts');
    expect(sidedness(['temple_l'])).toBe('links');
    expect(sidedness(['temple_l', 'shoulder_r'])).toBe('beidseitig');
    expect(sidedness(['top', 'forehead_c'])).toBe('mittig');
    expect(sidedness(['top', 'eye_l'])).toBe('links');
  });
  it('Zusammenfassung in fester Reihenfolge', () => {
    expect(locationSummary(['neck_r', 'temple_r'])).toBe('Schläfe rechts, Nacken rechts · rechtsseitig');
    expect(locationSummary(undefined)).toBe('');
  });
});
