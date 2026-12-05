import { describe, expect, it } from 'vitest';
import {
  activeEpisode,
  episodeDayNumber,
  episodeDays,
  episodeStats,
  intensityLabel,
  isLongRunning,
  partOfDayAt,
  peakIntensity,
  validateEpisode,
  whenLabel,
  type Episode,
  type PainEntry,
} from './episodes';

const ep = (id: string, startDate: string, endDate: string | null, kind: Episode['kind'] = 'migraine'): Episode => ({
  id,
  kind,
  startDate,
  startPart: 'vormittags',
  endDate,
  endPart: endDate ? 'abends' : null,
  createdAt: `${startDate}T08:00:00Z`,
  updatedAt: `${startDate}T08:00:00Z`,
});

describe('Episoden', () => {
  it('eine Migräne über drei Tage ist EINE Attacke, aber drei Migränetage', () => {
    const s = episodeStats([ep('a', '2026-12-01', '2026-12-03')], '2026-12-01', '2026-12-31', '2026-12-05');
    expect(s).toEqual({ attacks: 1, migraineDays: 3, headacheDays: 0 });
  });

  it('„heute hatte ich Migräne“ = Episode genau für diesen Tag', () => {
    expect(episodeDays(ep('a', '2026-12-05', '2026-12-05'), '2026-12-05')).toEqual(['2026-12-05']);
  });

  it('offene Episode läuft bis heute; Monatsgrenzen werden sauber geschnitten', () => {
    const open = ep('a', '2026-11-30', null);
    expect(episodeDays(open, '2026-12-02')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
    const dec = episodeStats([open], '2026-12-01', '2026-12-31', '2026-12-02');
    expect(dec).toEqual({ attacks: 0, migraineDays: 2, headacheDays: 0 });
  });

  it('Kopfschmerztage zählen nicht doppelt, wenn am selben Tag Migräne war', () => {
    const s = episodeStats(
      [ep('m', '2026-12-02', '2026-12-02'), ep('k', '2026-12-02', '2026-12-03', 'headache')],
      '2026-12-01',
      '2026-12-31',
      '2026-12-05',
    );
    expect(s).toEqual({ attacks: 1, migraineDays: 1, headacheDays: 1 });
  });

  it('gelöschte Episoden zählen nicht', () => {
    const del = { ...ep('a', '2026-12-01', '2026-12-01'), deletedAt: '2026-12-02T00:00:00Z' };
    expect(episodeStats([del], '2026-12-01', '2026-12-31', '2026-12-05').attacks).toBe(0);
    expect(activeEpisode([{ ...ep('b', '2026-12-01', null), deletedAt: 'x' }])).toBeNull();
  });

  it('aktive Episode = jüngste offene', () => {
    expect(activeEpisode([ep('alt', '2026-11-01', null), ep('neu', '2026-12-04', null), ep('zu', '2026-12-05', '2026-12-05')])?.id).toBe('neu');
  });

  it('Tag-Nummer und Hinweis nach mehr als 72 h (grob über Kalendertage)', () => {
    const open = ep('a', '2026-12-01', null);
    expect(episodeDayNumber(open, '2026-12-03')).toBe(3);
    expect(isLongRunning(open, '2026-12-03')).toBe(false);
    expect(isLongRunning(open, '2026-12-04')).toBe(true);
    expect(isLongRunning(ep('b', '2026-12-01', '2026-12-06'), '2026-12-07')).toBe(false);
  });

  it('Ende vor Beginn ist ungültig', () => {
    expect(validateEpisode({ startDate: '2026-12-05', endDate: '2026-12-04' })).toBeTruthy();
    expect(validateEpisode({ startDate: '2026-12-05', endDate: null })).toBeNull();
  });
});

describe('Skala und Tagesabschnitte', () => {
  it('Skala 0–10', () => {
    expect([0, 1, 3, 4, 6, 7, 9, 10].map(intensityLabel)).toEqual([
      'keine', 'leicht', 'leicht', 'mittel', 'mittel', 'stark', 'stark', 'sehr stark',
    ]);
  });
  it('Tagesabschnitte', () => {
    const at = (h: number) => new Date(2026, 11, 5, h, 30);
    expect([5, 10, 12, 15, 19, 23, 2].map((h) => partOfDayAt(at(h)))).toEqual([
      'morgens', 'vormittags', 'mittags', 'nachmittags', 'abends', 'nachts', 'nachts',
    ]);
  });
  it('Höchstwert einer Episode', () => {
    const p = (id: string, intensity: number, episodeId = 'e'): PainEntry => ({
      id, episodeId, intensity, date: '2026-12-05', time: null, partOfDay: null, createdAt: '', updatedAt: '',
    });
    expect(peakIntensity([p('1', 4), p('2', 8), p('3', 9, 'x'), { ...p('4', 10), deletedAt: 'x' }], 'e')).toBe(8);
    expect(peakIntensity([], 'e')).toBeNull();
  });
});

describe('Eindeutige Zeitangaben', () => {
  it('„In der Nacht“ gehört zum Folgetag, „Spätabends“ zum selben Tag', () => {
    expect(whenLabel('2026-12-06', 'nachtDavor')).toBe('Nacht von Sa auf So');
    expect(whenLabel('2026-12-05', 'nachts')).toBe('Samstag, spätabends');
    expect(whenLabel('2026-12-05', 'vormittags')).toBe('Samstag, vormittags');
    expect(whenLabel('2026-12-05', null)).toBe('Samstag');
    expect(whenLabel('2026-12-05', 'abends', { withDate: true })).toBe('Samstag, 5. Dezember, abends');
  });
});
