import { afterEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { AppDB } from './db';
import { SCHEMA_VERSIONS, type SchemaVersion } from './schema';
import { buildBackup, buildCsvZip, importBackup, parseBackup, restoreSnapshot, toCsv, BackupError } from './backup';
import { createSnapshot, listSnapshots, MAX_SNAPSHOTS } from './snapshots';
import { loadSettings, saveSetting } from './settings';
import { purgeDeleted, softDelete, undoDelete } from './softDelete';
import { unzipSync, strFromU8 } from 'fflate';

let n = 0;
const names: string[] = [];
function freshName() {
  const name = `test-${Date.now()}-${n++}`;
  names.push(name);
  return name;
}
afterEach(async () => {
  for (const name of names.splice(0)) await Dexie.delete(name);
});

const row = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  date: '2026-12-05',
  createdAt: '2026-12-05T10:00:00.000Z',
  updatedAt: '2026-12-05T10:00:00.000Z',
  ...extra,
});

describe('Migrationen', () => {
  it('legt vor einer Migration automatisch einen Schnappschuss an und behält die Daten', async () => {
    const name = freshName();
    const v1 = new AppDB(name);
    await v1.table('checkins').add(row('a', { mood: 3 }));
    v1.close();

    const next = SCHEMA_VERSIONS.length + 1;
    const v2: SchemaVersion = {
      version: next,
      stores: { checkins: 'id, date, mood' },
      upgrade: (tx) =>
        tx.table('checkins').toCollection().modify((r: Record<string, unknown>) => {
          r.migrated = true;
        }),
    };
    const db2 = new AppDB(name, [...SCHEMA_VERSIONS, v2]);
    await db2.open();
    expect(db2.verno).toBe(next);
    const snaps = await listSnapshots(db2);
    expect(snaps).toHaveLength(1);
    expect(snaps[0].reason).toContain(`Version ${next}`);
    expect(snaps[0].schemaVersion).toBe(next - 1);
    expect(snaps[0].tables.checkins).toEqual([row('a', { mood: 3 })]);
    expect(await db2.table('checkins').get('a')).toMatchObject({ mood: 3, migrated: true });
    db2.close();
  });

  it('Upgrade von Version 1 auf 2: Schnappschuss, Daten bleiben, Medikamente werden vorbelegt', async () => {
    const name = freshName();
    const v1 = new AppDB(name, SCHEMA_VERSIONS.slice(0, 1));
    await v1.table('episodes').add(row('e1', { startDate: '2026-12-01' }));
    v1.close();
    const v2 = new AppDB(name, SCHEMA_VERSIONS.slice(0, 2));
    await v2.open();
    expect(await v2.table('episodes').count()).toBe(1);
    expect(await v2.table('painEntries').count()).toBe(0);
    expect((await v2.table('medications').toArray()).map((m) => m.name)).toContain('Naproxen');
    expect((await listSnapshots(v2))[0].tables.episodes).toHaveLength(1);
    v2.close();
  });

  it('Version 3: ungenutzte alte Vorschläge weg, genutzte ausgeblendet, Eletriptan neu', async () => {
    const name = freshName();
    const v2 = new AppDB(name, SCHEMA_VERSIONS.slice(0, 2));
    await v2.open();
    await v2.table('medications').bulkAdd([
      { id: 'p', name: 'Paracetamol', category: 'simple', sortOrder: 2 },
      { id: 's', name: 'Sumatriptan', category: 'triptan', sortOrder: 3 },
    ]);
    await v2.table('medIntakes').add(row('i1', { medicationId: 's' }));
    v2.close();
    const v3 = new AppDB(name, SCHEMA_VERSIONS.slice(0, 3));
    await v3.open();
    const meds = await v3.table('medications').toArray();
    expect(meds.find((m) => m.name === 'Paracetamol')).toBeUndefined();
    expect(meds.find((m) => m.name === 'Sumatriptan')?.hidden).toBe(true);
    expect(meds.filter((m) => m.name === 'Eletriptan')).toHaveLength(1);
    v3.close();
    const v4 = new AppDB(name);
    await v4.open();
    expect((await v4.table('symptoms').toArray()).some((s) => s.name === 'Kribbeln' && s.withBody && s.group === 'body')).toBe(true);
    v4.close();
  });

  it('Version 5: Selbsthilfe angepasst, genutzte Einträge nur ausgeblendet, Gruppen gesetzt', async () => {
    const name = freshName();
    const v4 = new AppDB(name, SCHEMA_VERSIONS.slice(0, 4));
    await v4.open();
    // Stand einer älteren Installation nachbilden
    await v4.table('reliefMeasures').clear();
    await v4.table('reliefMeasures').bulkAdd([
      { id: 'a', name: 'Akupressur', sortOrder: 0 },
      { id: 'p', name: 'Pfefferminzöl', sortOrder: 1 },
      { id: 'd', name: 'Duschen / Baden', sortOrder: 2 },
      { id: 'k', name: 'Koffein', sortOrder: 3 },
    ]);
    await v4.table('reliefEntries').add(row('r1', { measureId: 'p' }));
    v4.close();
    const v5 = new AppDB(name);
    await v5.open();
    const after = await v5.table('reliefMeasures').toArray();
    expect(after.find((r) => r.name === 'Akupressur')).toBeUndefined();
    expect(after.find((r) => r.name === 'Pfefferminzöl')?.hidden).toBe(true);
    expect(after.find((r) => r.name === 'Duschen / Baden')).toBeUndefined();
    expect(after.filter((r) => r.name === 'Duschen' || r.name === 'Baden')).toHaveLength(2);
    expect(after.find((r) => r.name === 'Koffein')?.group).toBe('food');
    expect((await v5.table('symptoms').toArray()).every((s) => s.group)).toBe(true);
    v5.close();
  });

  it('frische Installation: keine Schnappschüsse, Medikamente vorbelegt', async () => {
    const db = new AppDB(freshName());
    await db.open();
    expect(await db.snapshots.count()).toBe(0);
    expect((await db.table('medications').orderBy('sortOrder').toArray()).map((m) => m.name)).toEqual(['Naproxen', 'Ibuprofen', 'Eletriptan']);
    expect(await db.table('symptoms').count()).toBeGreaterThan(10);
    expect(await db.table('reliefMeasures').count()).toBeGreaterThan(10);
    db.close();
  });
});

describe('Einstellungen', () => {
  it('liefert Standardwerte und speichert Änderungen', async () => {
    const db = new AppDB(freshName());
    expect(await loadSettings(db)).toMatchObject({ dayStartHour: 4, migraineMode: false, affirmationsOn: true });
    await saveSetting(db, 'migraineMode', true);
    await saveSetting(db, 'dayStartHour', 5);
    expect(await loadSettings(db)).toMatchObject({ dayStartHour: 5, migraineMode: true });
    db.close();
  });
});

describe('Backup', () => {
  it('Export → Import ergibt denselben Datenstand', async () => {
    const a = new AppDB(freshName());
    await a.table('episodes').add(row('e1', { startDate: '2026-12-01', note: 'Text; mit "Zeichen"' }));
    await a.table('medications').add({ id: 'm1', name: 'Naproxen', sortOrder: 1, createdAt: '', updatedAt: '' });
    await saveSetting(a, 'dayStartHour', 5);
    const backup = await buildBackup(a, new Date('2026-12-05T12:00:00Z'));
    expect(backup.exportedAt).toBe('2026-12-05T12:00:00.000Z');
    expect(backup.tables.snapshots).toBeUndefined();

    const b = new AppDB(freshName());
    await b.table('checkins').add(row('alt'));
    await importBackup(b, JSON.stringify(backup));
    expect(await b.table('episodes').toArray()).toEqual(backup.tables.episodes);
    expect(await b.table('checkins').count()).toBe(0);
    expect((await loadSettings(b)).dayStartHour).toBe(5);
    // Vor dem Import wurde der alte Stand gesichert …
    const [snap] = await listSnapshots(b);
    expect(snap.tables.checkins).toEqual([row('alt')]);
    // … und lässt sich wiederherstellen.
    await restoreSnapshot(b, snap);
    expect(await b.table('checkins').count()).toBe(1);
    expect(await b.table('episodes').count()).toBe(0);
    a.close();
    b.close();
  });

  it('App-Sperre wird nie exportiert und beim Import nicht überschrieben', async () => {
    const a = new AppDB(freshName());
    await a.settings.put({ key: 'lock', value: { credentialId: 'A', recoveryHash: 'x', afterMinutes: 1 } });
    const backup = await buildBackup(a);
    expect(backup.tables.settings.some((r) => (r as { key: string }).key === 'lock')).toBe(false);
    const b = new AppDB(freshName());
    await b.settings.put({ key: 'lock', value: { credentialId: 'B', recoveryHash: 'y', afterMinutes: 0 } });
    backup.tables.settings.push({ key: 'lock', value: { credentialId: 'FREMD' } });
    await importBackup(b, JSON.stringify(backup));
    expect((await b.settings.get('lock'))?.value).toMatchObject({ credentialId: 'B' });
    a.close();
    b.close();
  });

  it('lehnt fremde, kaputte oder zu neue Dateien ab, ohne etwas zu verändern', async () => {
    expect(() => parseBackup('kein json')).toThrow(BackupError);
    expect(() => parseBackup('{"format":"anders"}')).toThrow(/keine Sicherung/);
    const base = { format: 'mymigi-backup', formatVersion: 1, schemaVersion: 1, tables: {} };
    expect(() => parseBackup(JSON.stringify({ ...base, schemaVersion: 99 }))).toThrow(/neueren/);
    expect(() => parseBackup(JSON.stringify({ ...base, tables: { hacker: [] } }))).toThrow(/Unbekannte/);
    expect(() => parseBackup(JSON.stringify({ ...base, tables: { episodes: [{ x: 1 }] } }))).toThrow(/Kennung/);

    const db = new AppDB(freshName());
    await db.table('checkins').add(row('bleibt'));
    await expect(importBackup(db, '{"format":"anders"}')).rejects.toThrow();
    expect(await db.table('checkins').count()).toBe(1);
    expect(await db.snapshots.count()).toBe(0);
    db.close();
  });

  it('CSV: Semikolon, Anführungszeichen, Objekte als JSON, ZIP pro Tabelle', async () => {
    const csv = toCsv([
      { id: '1', date: '2026-12-05', note: 'a;b "c"', tags: ['x'] },
      { id: '2', extra: 5 },
    ]);
    expect(csv).toBe('id;date;extra;note;tags\r\n1;2026-12-05;;"a;b ""c""";"[""x""]"\r\n2;;5;;\r\n');

    const db = new AppDB(freshName());
    await db.table('sleep').add(row('s1'));
    const files = unzipSync(buildCsvZip(await buildBackup(db)));
    expect(Object.keys(files).sort()).toEqual(['medications.csv', 'reliefMeasures.csv', 'sleep.csv', 'symptoms.csv']);
    expect([...files['sleep.csv'].slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // UTF-8-BOM für Excel
    expect(strFromU8(files['sleep.csv'])).toContain('id;date;createdAt;updatedAt');
    db.close();
  });

  it(`behält höchstens ${MAX_SNAPSHOTS} Schnappschüsse`, async () => {
    const db = new AppDB(freshName());
    for (let i = 0; i < MAX_SNAPSHOTS + 2; i++) await createSnapshot(db, `Test ${i}`);
    expect(await db.snapshots.count()).toBe(MAX_SNAPSHOTS);
    db.close();
  });
});

describe('Soft-Delete', () => {
  it('löschen, rückgängig machen, endgültig entfernen nach 30 Tagen', async () => {
    const db = new AppDB(freshName());
    await db.table('drinks').bulkAdd([row('d1'), row('d2')]);
    await softDelete(db, 'drinks', 'd1');
    expect((await db.table('drinks').get('d1')).deletedAt).toBeTruthy();
    await undoDelete(db, 'drinks', 'd1');
    expect((await db.table('drinks').get('d1')).deletedAt).toBeNull();

    await db.table('drinks').update('d2', { deletedAt: '2026-10-01T00:00:00.000Z' });
    expect(await purgeDeleted(db, ['drinks'], 30, new Date('2026-12-05'))).toBe(1);
    expect(await db.table('drinks').count()).toBe(1);
    db.close();
  });
});
