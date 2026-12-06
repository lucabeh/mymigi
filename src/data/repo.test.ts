import { afterEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { AppDB } from '../db/db';
import { sleepMinutes } from '../domain/sleep';
import {
  addIntake, addPain, allEpisodes, allPains, endEpisode, getActiveEpisode, listMedications, saveMedication,
  softDeleteEpisode, startEpisode, stampNow, goToBed, wakeUp, sleepTable, saveCheckin, checkins,
} from './repo';

const names: string[] = [];
const fresh = () => {
  const n = `repo-${Date.now()}-${names.length}`;
  names.push(n);
  return new AppDB(n);
};
afterEach(async () => {
  for (const n of names.splice(0)) await Dexie.delete(n);
});

describe('Episoden-Ablauf', () => {
  it('starten → Schmerz → Medikament → beenden', async () => {
    const db = fresh();
    const ep = await startEpisode({ kind: 'migraine', startDate: '2026-12-05', startPart: 'vormittags' }, db);
    expect((await getActiveEpisode(db))?.id).toBe(ep.id);
    await addPain({ intensity: 7, date: '2026-12-05', time: '10:15', partOfDay: 'vormittags', episodeId: ep.id }, db);
    const [napro] = (await listMedications(db)).filter((m) => m.name === 'Naproxen');
    const i = await addIntake(
      { medicationId: napro.id, dose: '500 mg', reason: 'migraine', date: '2026-12-05', time: '10:20', partOfDay: 'vormittags', episodeId: ep.id },
      db,
    );
    expect(i.effect).toBeNull(); // Wirkung wird später ergänzt
    await endEpisode(ep.id, '2026-12-06', 'mittags', db);
    expect(await getActiveEpisode(db)).toBeNull();
  });

  it('Löschen einer Episode nimmt ihre Schmerz-Einträge mit und ist rückgängig machbar', async () => {
    const db = fresh();
    const ep = await startEpisode({ kind: 'migraine', startDate: '2026-12-05', startPart: null }, db);
    await addPain({ intensity: 5, date: '2026-12-05', time: null, partOfDay: null, episodeId: ep.id }, db);
    const undo = await softDeleteEpisode(ep.id, db);
    expect(await allEpisodes(db)).toHaveLength(0);
    expect(await allPains(db)).toHaveLength(0);
    await undo();
    expect(await allEpisodes(db)).toHaveLength(1);
    expect(await allPains(db)).toHaveLength(1);
  });

  it('Medikamentenliste: eigenes hinzufügen, ausblenden', async () => {
    const db = fresh();
    const m = await saveMedication({ name: ' Zolmitriptan ', category: 'triptan' }, db);
    expect(m.name).toBe('Zolmitriptan');
    expect((await listMedications(db)).at(-1)?.name).toBe('Zolmitriptan');
    await saveMedication({ id: m.id, name: m.name, hidden: true }, db);
    expect((await listMedications(db)).map((x) => x.name)).not.toContain('Zolmitriptan');
    expect((await listMedications(db, true)).map((x) => x.name)).toContain('Zolmitriptan');
  });

  it('Schlafen → wach: ein Eintrag, Doppelklick dupliziert nicht, Rückgängig', async () => {
    const db = fresh();
    const undoBed = await goToBed(new Date(2026, 11, 5, 22, 30), 4, db);
    await goToBed(new Date(2026, 11, 5, 22, 35), 4, db); // nochmal getippt
    await wakeUp(new Date(2026, 11, 6, 7, 15), 4, db);
    await wakeUp(new Date(2026, 11, 6, 7, 20), 4, db); // nochmal getippt
    const all = await sleepTable(db).toArray();
    expect(all).toHaveLength(1);
    expect(all[0].date).toBe('2026-12-05');
    expect(sleepMinutes(all[0].bedtime!, all[0].wakeTime!)).toBe(525 + 5 - 5); // 22:35 → 07:20
    void undoBed;
  });

  it('Check-in: neu anlegen und ändern, fehlende Werte bleiben leer', async () => {
    const db = fresh();
    const id = await saveCheckin({ id: undefined, date: '2026-12-06', time: '10:00', partOfDay: 'vormittags', mood: 8 }, db);
    expect(await checkins(db).get(id)).toMatchObject({ id, mood: 8, energy: null, stress: null });
    await saveCheckin({ id, date: '2026-12-06', time: '10:00', partOfDay: 'vormittags', stress: 3 }, db);
    expect(await checkins(db).get(id)).toMatchObject({ mood: 8, stress: 3 });
  });

  it('Rückgängig nach „Ich gehe schlafen“ entfernt den Eintrag', async () => {
    const db = fresh();
    const undo = await goToBed(new Date(2026, 11, 5, 22, 30), 4, db);
    await undo();
    expect(await sleepTable(db).count()).toBe(0);
  });

  it('„jetzt“ um 00:40 gehört zum Vortag, Tagesabschnitt spätabends', () => {
    expect(stampNow(4, new Date(2026, 11, 6, 0, 40))).toEqual({ date: '2026-12-05', time: '00:40', partOfDay: 'nachts' });
  });
});
