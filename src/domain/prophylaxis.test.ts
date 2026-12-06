import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAN, doseState, firstUncovered, icsEvent, markDone, markReceived, rxDueDate, rxState, upcoming, type ProphylaxisPlan } from './prophylaxis';

const plan = (p: Partial<ProphylaxisPlan> = {}): ProphylaxisPlan => ({ ...DEFAULT_PLAN, name: 'Prophylaxe', nextDate: '2026-12-16', ...p });

describe('Prophylaxe alle 28 Tage', () => {
  it('16.12.2026 → Folgetermin 13.01.2027', () => {
    expect(upcoming(plan(), 3)).toEqual(['2026-12-16', '2027-01-13', '2027-02-10']);
  });

  it('nichts zu Hause: Rezept 14 Tage vorher = 02.12.2026, beim Einrichten am 06.12. bereits überfällig', () => {
    expect(rxDueDate(plan())).toBe('2026-12-02');
    expect(rxState(plan(), '2026-12-06')).toEqual({ kind: 'overdue', since: '2026-12-02', days: 4 });
  });

  it('1 Spritze zu Hause + Reserve 1 → trotzdem überfällig seit 02.12.', () => {
    expect(rxDueDate(plan({ atHome: 1, reserve: 1 }))).toBe('2026-12-02');
  });

  it('nach Erhalt: Vorrat +1, nächstes Rezept 30.12.2026', () => {
    const p = markReceived(plan({ atHome: 1, reserve: 1, rxStatus: 'ordered' }));
    expect(p.atHome).toBe(2);
    expect(p.rxStatus).toBe('none');
    expect(rxDueDate(p)).toBe('2026-12-30');
  });

  it('Termin am 16.12. erledigt → nächster 13.01.2027, Rezept weiter 30.12.', () => {
    const p = markDone(markReceived(plan({ atHome: 1, reserve: 1 })), '2026-12-16');
    expect(p.nextDate).toBe('2027-01-13');
    expect(p.atHome).toBe(1);
    expect(rxDueDate(p)).toBe('2026-12-30');
  });

  it('verschobener Termin: nächster ab tatsächlichem Datum', () => {
    expect(markDone(plan(), '2026-12-18').nextDate).toBe('2027-01-15');
  });

  it('Vierteljahresrezept: 3 Dosen pro Rezept', () => {
    const p = markReceived(plan({ perPrescription: 3 }));
    expect(p.atHome).toBe(3);
    expect(firstUncovered(p)).toBe('2027-03-10');
  });

  it('Intervall und Vorlauf einstellbar', () => {
    expect(rxDueDate(plan({ leadDays: 7 }))).toBe('2026-12-09');
    expect(upcoming(plan({ intervalDays: 30 }), 2)[1]).toBe('2027-01-15');
  });

  it('Rezept-Status bald / ok, Termin-Status', () => {
    expect(rxState(plan(), '2026-11-28').kind).toBe('soon');
    expect(rxState(plan(), '2026-11-10').kind).toBe('ok');
    expect(doseState(plan(), '2026-12-16')).toEqual({ kind: 'today' });
    expect(doseState(plan(), '2026-12-10')).toEqual({ kind: 'upcoming', days: 6 });
    expect(doseState(plan(), '2026-12-17')).toEqual({ kind: 'overdue', days: 1 });
  });

  it('Kalenderdatei ist gültig aufgebaut', () => {
    const ics = icsEvent('Prophylaxe; Spritze', '2026-12-16', 'x@y');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261216');
    expect(ics).toContain('DTEND;VALUE=DATE:20261217');
    expect(ics).toContain('SUMMARY:Prophylaxe\\; Spritze');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
});
