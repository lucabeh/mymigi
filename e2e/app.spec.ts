import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

async function openFresh(page: Page) {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('Startseite, Navigation und Tageswechsel-Einstellung', async ({ page }) => {
  await openFresh(page);
  await expect(page.getByText('Migräne-Modus', { exact: true })).toBeVisible();

  for (const [label, heading] of [
    ['Journal', 'Journal'],
    ['Zyklus', 'Zyklus'],
    ['Insights', 'Insights'],
    ['Einstellungen', 'Einstellungen'],
  ]) {
    await page.getByRole('navigation').getByRole('button', { name: label }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }

  // Einstellung wird sofort gespeichert und übersteht einen Neustart
  await page.getByTestId('day-start').selectOption('5');
  await page.reload();
  await expect(page.getByTestId('day-start')).toHaveValue('5');
});

test('Migräne-Modus bleibt nach Neustart aktiv, bis er beendet wird', async ({ page }) => {
  await openFresh(page);
  await page.getByTestId('migraine-on').click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'migraine');
  await expect(page.getByRole('navigation')).toHaveCount(0);
  for (const a of ['Schmerz', 'Symptome', 'Kopfkarte', 'Medikamente', 'Selbsthilfe', 'Speichern']) {
    await expect(page.getByRole('button', { name: new RegExp(a) })).toBeVisible();
  }
  // Keine Animationen
  const anim = await page.locator('.page').evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe('none');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'migraine');

  await page.getByTestId('migraine-off').click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day');
  await page.reload();
  await expect(page.getByTestId('migraine-on')).toBeVisible();
});

test('Export → Import → Schnappschuss → Daten löschen (doppelt bestätigt)', async ({ page }, info) => {
  await page.goto('./#/einstellungen');
  await page.getByTestId('day-start').selectOption('3');

  // JSON-Export
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-json').click()]);
  expect(dl.suggestedFilename()).toMatch(/^myMigi-sicherung-\d{4}-\d{2}-\d{2}\.json$/);
  const file = info.outputPath('backup.json');
  await dl.saveAs(file);
  const backup = JSON.parse(readFileSync(file, 'utf8'));
  expect(backup.format).toBe('mymigi-backup');
  expect(backup.tables.settings).toContainEqual({ key: 'dayStartHour', value: 3 });

  // CSV-Export
  const [zip] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-csv').click()]);
  expect(zip.suggestedFilename()).toMatch(/\.zip$/);

  // Einstellung ändern, dann Sicherung wieder einspielen
  await page.getByTestId('day-start').selectOption('6');
  backup.tables.checkins = [
    { id: 'c1', date: '2026-12-05', createdAt: '2026-12-05T08:00:00Z', updatedAt: '2026-12-05T08:00:00Z' },
  ];
  await page.getByTestId('import-file').setInputFiles({
    name: 'sicherung.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.getByText(/mit 1\s+Einträgen/)).toBeVisible();
  await page.getByTestId('confirm-import').click();
  await expect(page.getByText('Sicherung importiert.')).toBeVisible();
  await expect(page.getByTestId('day-start')).toHaveValue('3');
  await expect(page.getByTestId('snapshots').locator('li')).toHaveCount(1);

  // Ungültige Datei wird abgelehnt
  await page.getByTestId('import-file').setInputFiles({
    name: 'fremd.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hallo":1}'),
  });
  await expect(page.getByText('Das ist keine Sicherung dieser App.')).toBeVisible();

  // Löschen: zwei Bestätigungen, zweite erst nach Eingabe von LÖSCHEN
  await page.getByTestId('wipe').click();
  await page.getByTestId('wipe-next').click();
  await expect(page.getByTestId('wipe-final')).toBeDisabled();
  await page.getByTestId('wipe-input').fill('löschen');
  await expect(page.getByTestId('wipe-final')).toBeEnabled();
  await page.getByTestId('wipe-final').click();
  await expect(page.getByTestId('migraine-on')).toBeVisible();
  await page.goto('./#/einstellungen');
  await expect(page.getByTestId('day-start')).toHaveValue('4');
  await expect(page.getByTestId('no-snapshots')).toBeVisible();
});

test('Manifest und Service Worker sind installierbar konfiguriert', async ({ page, request }) => {
  const res = await request.get('manifest.webmanifest');
  expect(res.ok()).toBeTruthy();
  const m = await res.json();
  expect(m.display).toBe('standalone');
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  await openFresh(page);
  const sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return !!reg.active;
  });
  expect(sw).toBe(true);
});
