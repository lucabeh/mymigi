import { describe, expect, it } from 'vitest';
import { CHECKIN_SCALES, scaleWord } from './tracking';

describe('Check-in-Skalen', () => {
  it('Wörter zu Werten', () => {
    expect(scaleWord(CHECKIN_SCALES.mood.words, 0)).toBe('sehr schlecht');
    expect(scaleWord(CHECKIN_SCALES.mood.words, 10)).toBe('sehr gut');
    expect(scaleWord(CHECKIN_SCALES.stress.words, 5)).toBe('spürbar');
  });
});
