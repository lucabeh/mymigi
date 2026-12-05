import { describe, expect, it } from 'vitest';
import { dayFor, formatDuration, partFor, planGoToBed, planWake, sleepMinutes, type SleepEntry } from './sleep';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m); // Dezember 2026
const iso = (d: Date) => d.toISOString();
const entry = (id: string, date: string, bed: Date | null, wake: Date | null = null): SleepEntry => ({
  id, date, bedtime: bed && iso(bed), wakeTime: wake && iso(wake), createdAt: '', updatedAt: '',
});

describe('Schlafdauer', () => {
  it('22:30 → 07:15 = 8 h 45 min', () => {
    const min = sleepMinutes(iso(at(5, 22, 30)), iso(at(6, 7, 15)));
    expect(min).toBe(525);
    expect(formatDuration(min)).toBe('8 h 45 min');
  });
});

describe('„Ich gehe schlafen“ schließt den Tag ab', () => {
  const sat22 = entry('s', '2026-12-05', at(5, 22, 0));

  it('Sa 22:00 ins Bett → Migräne um 23:00 gehört schon zum Sonntag, „In der Nacht“', () => {
    expect(dayFor(at(5, 23, 0), [sat22], 4)).toBe('2026-12-06');
    expect(partFor(at(5, 23, 0), [sat22])).toBe('nachtDavor');
  });
  it('Sa 00:30 (So früh) ins Bett gehört noch zu Samstag; Migräne um 3:00 → Sonntag', () => {
    const plan = planGoToBed([], at(6, 0, 30), 4);
    expect(plan).toEqual({ kind: 'create', date: '2026-12-05' });
    const late = entry('l', '2026-12-05', at(6, 0, 30));
    expect(dayFor(at(6, 3, 0), [late], 4)).toBe('2026-12-06');
    expect(partFor(at(6, 3, 0), [late])).toBe('nachtDavor');
  });
  it('ohne Schlaf-Eintrag gilt 4:00: 00:30 noch wach = Samstag, spätabends', () => {
    expect(dayFor(at(6, 0, 30), [], 4)).toBe('2026-12-05');
    expect(partFor(at(6, 0, 30), [])).toBe('nachts');
  });
  it('nach dem Aufwachen normal weiter', () => {
    const night = entry('n', '2026-12-05', at(5, 22, 30), at(6, 7, 15));
    expect(dayFor(at(6, 8, 0), [night], 4)).toBe('2026-12-06');
    expect(partFor(at(6, 8, 0), [night])).toBe('morgens');
    expect(partFor(at(6, 6, 0), [night])).toBe('morgens'); // noch im Bett, aber nach 4 Uhr
  });
  it('vergessenes „Ich bin wach“: nach 16 h gilt die Nacht als vorbei', () => {
    expect(dayFor(at(6, 20, 0), [sat22], 4)).toBe('2026-12-06'); // über Fallback ohnehin Sonntag
    expect(partFor(at(6, 21, 0), [sat22])).toBe('abends');
  });
});

describe('Doppelklick-Schutz', () => {
  it('nochmal „schlafen“ in derselben Nacht aktualisiert', () => {
    expect(planGoToBed([entry('s', '2026-12-05', at(5, 22, 0))], at(5, 23, 30), 4)).toEqual({ kind: 'update', id: 's' });
  });
  it('„wach“ beendet die offene Nacht; zweites „wach“ innerhalb 15 min aktualisiert', () => {
    const open = entry('s', '2026-12-05', at(5, 22, 0));
    expect(planWake([open], at(6, 7, 0), 4)).toEqual({ kind: 'update', id: 's' });
    const done = entry('s', '2026-12-05', at(5, 22, 0), at(6, 7, 0));
    expect(planWake([done], at(6, 7, 10), 4)).toEqual({ kind: 'update', id: 's' });
    expect(planWake([done], at(6, 7, 20), 4)).toEqual({ kind: 'create', date: '2026-12-05' });
  });
  it('„wach“ ohne vorheriges „schlafen“ legt die Nacht davor an', () => {
    expect(planWake([], at(6, 7, 0), 4)).toEqual({ kind: 'create', date: '2026-12-05' });
  });
});
