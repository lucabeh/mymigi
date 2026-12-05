import { describe, expect, it } from 'vitest';
import { addDays, logicalDate, toIsoDate } from './day';

const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi);

describe('logischer Tag (Tageswechsel 4:00)', () => {
  it('„schlafen gehen“ um 00:40 gehört zum Vortag', () => {
    expect(logicalDate(at(2026, 12, 6, 0, 40))).toBe('2026-12-05');
  });
  it('03:59 gehört noch zum Vortag, 04:00 ist der neue Tag', () => {
    expect(logicalDate(at(2026, 12, 6, 3, 59))).toBe('2026-12-05');
    expect(logicalDate(at(2026, 12, 6, 4, 0))).toBe('2026-12-06');
  });
  it('funktioniert über Monats- und Jahresgrenzen', () => {
    expect(logicalDate(at(2027, 1, 1, 1, 30))).toBe('2026-12-31');
    expect(logicalDate(at(2026, 3, 1, 2, 0))).toBe('2026-02-28');
  });
  it('Tagesbeginn ist einstellbar', () => {
    expect(logicalDate(at(2026, 12, 6, 0, 40), 0)).toBe('2026-12-06');
    expect(logicalDate(at(2026, 12, 6, 5, 30), 6)).toBe('2026-12-05');
  });
  it('Sommerzeit-Umstellung verschiebt den Tag nicht', () => {
    expect(logicalDate(at(2026, 3, 29, 3, 30))).toBe('2026-03-28');
    expect(logicalDate(at(2026, 10, 25, 12, 0))).toBe('2026-10-25');
  });
});

describe('Datumshilfen', () => {
  it('toIsoDate nutzt lokale Zeit', () => {
    expect(toIsoDate(at(2026, 12, 5, 23, 59))).toBe('2026-12-05');
  });
  it('addDays über Jahresgrenze', () => {
    expect(addDays('2026-12-16', 28)).toBe('2027-01-13');
    expect(addDays('2026-12-16', -14)).toBe('2026-12-02');
  });
});
