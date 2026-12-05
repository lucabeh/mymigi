import { describe, expect, it } from 'vitest';
import { countMedDays, overuseHint, type MedIntake, type Medication } from './meds';

const med = (id: string, category: Medication['category']): Medication => ({
  id, name: id, category, usualDose: '', hidden: false, sortOrder: 0, createdAt: '', updatedAt: '',
});
const meds = [med('suma', 'triptan'), med('napro', 'simple'), med('kombi', 'combination'), med('pro', 'prophylaxis')];
let n = 0;
const intake = (medicationId: string, date: string, extra: Partial<MedIntake> = {}): MedIntake => ({
  id: String(n++), medicationId, date, episodeId: null, time: null, partOfDay: null, dose: '', reason: 'migraine',
  effect: null, sideEffects: '', createdAt: '', updatedAt: '', ...extra,
});
const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;

describe('Medikamenten-Tage (ICHD-3)', () => {
  it('zählt Tage, nicht Einnahmen; Prophylaxe zählt nicht', () => {
    const c = countMedDays(
      [intake('suma', day(1)), intake('suma', day(1)), intake('kombi', day(2)), intake('napro', day(2)), intake('pro', day(3)),
       intake('napro', day(4), { deletedAt: 'x' }), intake('napro', '2026-11-30')],
      meds, day(1), day(31),
    );
    expect(c).toEqual({ triptanDays: 2, simpleDays: 1, anyAcuteDays: 2 });
  });

  it('kein Hinweis bei wenigen Tagen', () => {
    expect(overuseHint({ triptanDays: 3, simpleDays: 4, anyAcuteDays: 6 }).level).toBe('none');
  });
  it('sanfter Hinweis ab 8 Triptan-Tagen, erreicht ab 10', () => {
    expect(overuseHint({ triptanDays: 8, simpleDays: 0, anyAcuteDays: 8 }).level).toBe('approaching');
    const h = overuseHint({ triptanDays: 10, simpleDays: 0, anyAcuteDays: 10 });
    expect(h.level).toBe('reached');
    expect(h.text).toContain('10 Tagen Triptane');
  });
  it('nur einfache Schmerzmittel: Hinweis ab 13, erreicht ab 15', () => {
    expect(overuseHint({ triptanDays: 0, simpleDays: 12, anyAcuteDays: 12 }).level).toBe('none');
    expect(overuseHint({ triptanDays: 0, simpleDays: 13, anyAcuteDays: 13 }).level).toBe('approaching');
    expect(overuseHint({ triptanDays: 0, simpleDays: 15, anyAcuteDays: 15 }).level).toBe('reached');
  });
  it('verschiedene Klassen zusammen: erreicht ab 10 Tagen', () => {
    expect(overuseHint({ triptanDays: 4, simpleDays: 6, anyAcuteDays: 10 }).level).toBe('reached');
    expect(overuseHint({ triptanDays: 3, simpleDays: 5, anyAcuteDays: 8 }).level).toBe('approaching');
  });
  it('Texte dramatisieren nicht', () => {
    const t = overuseHint({ triptanDays: 12, simpleDays: 0, anyAcuteDays: 12 }).text;
    expect(t).not.toMatch(/Gefahr|Warnung|sofort|!/);
  });
});
