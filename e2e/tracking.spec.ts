import { expect, test } from '@playwright/test';

test('Check-in mit Schiebereglern, alles optional, änderbar', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('tile-checkin').click();
  const sheet = page.getByTestId('sheet-checkin');
  const mood = sheet.getByRole('slider', { name: 'Befinden' });
  const box = (await mood.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2);
  await expect(mood).toHaveAttribute('aria-valuenow', '8');
  await sheet.getByRole('slider', { name: 'Stress' }).focus();
  await page.keyboard.press('ArrowLeft'); // links = gestresster: Mitte 5 → Stress 6
  await page.getByTestId('save-checkin').click();
  await expect(page.getByTestId('tile-checkin')).toContainText('Befinden 8 · Stress 6');
  // Energie bleibt leer – fehlende Angaben sind kein Fehler
  await page.getByTestId('tile-checkin').click();
  await expect(page.getByTestId('sheet-checkin').getByRole('slider', { name: 'Energie' })).not.toHaveAttribute('aria-valuenow');
});

test('Symptome ohne Kopfschmerz, Kribbeln mit Körperstellen', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('tile-symptoms').click();
  const sheet = page.getByTestId('sheet-symptoms');
  await sheet.getByRole('button', { name: 'Schwindel' }).click();
  await sheet.getByRole('button', { name: 'Kribbeln', exact: true }).click();
  await sheet.getByRole('radiogroup', { name: 'Schwindel: Stärke' }).getByRole('radio', { name: 'leicht' }).click();
  await sheet.getByRole('button', { name: 'Hand links' }).click();
  await page.getByTestId('save-symptoms').click();
  await expect(page.getByTestId('today')).toContainText('Schwindel · leicht');
  await expect(page.getByTestId('today')).toContainText('Kribbeln · Hand links');
  await expect(page.getByTestId('active-episode')).toHaveCount(0); // keine Migräne gestartet
});

test('Selbsthilfe im Migräne-Modus, Bewertung später, Atemübung', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('migraine-on').click();
  await page.getByTestId('m-pain').click();
  await page.getByTestId('sheet-pain').getByRole('radio', { name: /^7 –/ }).click();
  await page.getByTestId('save-pain').click();
  await page.getByTestId('m-relief').click();
  await page.getByTestId('sheet-relief').getByRole('button', { name: 'Dunkler Raum' }).click();
  await page.getByTestId('m-symptoms').click();
  await page.getByTestId('sheet-symptoms').getByRole('button', { name: 'Übelkeit' }).click();
  await page.getByTestId('save-symptoms').click();
  await page.getByTestId('m-save').click();
  await expect(page.getByText(/Schmerz 7, 1 Symptom, 1× Selbsthilfe/)).toBeVisible();
  await page.getByTestId('migraine-off').click();
  await page.getByTestId('exit-keep').click();

  await page.getByTestId('episode-summary').click();
  const ep = page.getByTestId('sheet-episode');
  await expect(ep).toContainText('Übelkeit');
  await ep.getByRole('button', { name: /Dunkler Raum/ }).click();
  const edit = page.getByTestId('sheet-relief-edit');
  await expect(edit).toContainText('Schmerz vorher 7');
  await edit.getByRole('radio', { name: 'gut', exact: true }).click();
  await edit.getByRole('button', { name: 'Schließen' }).click();
  await expect(page.getByTestId('sheet-episode').getByRole('button', { name: /Dunkler Raum/ })).toContainText('gut');
  await page.getByTestId('sheet-episode').getByRole('button', { name: 'Schließen' }).click();

  // Tag-Modus: Koffein → direkt „Was genau?“, Schmerz danach wieder entfernbar
  await page.getByTestId('tile-relief').click();
  await page.getByTestId('sheet-relief').getByRole('button', { name: 'Koffein' }).click();
  const k = page.getByTestId('sheet-relief-edit');
  await k.getByRole('button', { name: 'Cola' }).click();
  await k.getByRole('radio', { name: /^3 –/ }).click();
  await k.getByTestId('clear-pain-after').click();
  await expect(k.getByRole('slider', { name: 'Schmerzstärke' })).not.toHaveAttribute('aria-valuenow');
  await k.getByRole('button', { name: 'Schließen' }).click();
  await expect(page.getByTestId('today')).toContainText('Koffein');

  await page.getByTestId('tile-relief').click();
  await page.getByTestId('sheet-relief').getByRole('button', { name: 'Atemübung' }).click();
  await expect(page.getByTestId('sheet-breathing')).toContainText('Einatmen');
  await expect(page.getByTestId('breath-round')).toHaveText('Runde 1');
  await expect(page.getByTestId('sheet-breathing')).not.toContainText('je 4 Sekunden');
});

test('Prophylaxe: einrichten, Rezept überfällig, erhalten, Termin erledigt', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T10:00:00+01:00'));
  await page.goto('./');
  await page.getByTestId('pro-setup').click();
  await page.getByTestId('pro-name').fill('Testpräparat');
  await page.getByTestId('pro-next').fill('2026-12-16');
  await page.getByTestId('pro-atHome').fill('1');
  await page.getByTestId('pro-reserve').fill('1');
  await expect(page.getByTestId('pro-preview')).toContainText('Mi 16. Dezember → Mi 13. Januar → Mi 10. Februar');
  await page.getByTestId('save-prophylaxis').click();

  const card = page.getByTestId('pro-card');
  await expect(card).toContainText('in 10 Tagen');
  await expect(page.getByTestId('pro-rx')).toContainText('Rezept besorgen – seit Mi, 2. Dezember fällig');
  await page.getByTestId('rx-planned').fill('2026-12-07');
  await expect(page.getByTestId('pro-rx')).toContainText('Geplant: Mo, 7. Dezember');
  await page.getByTestId('rx-ordered').click();
  await expect(page.getByTestId('pro-rx')).toContainText('ist bestellt');
  await page.getByTestId('rx-received').click();
  await expect(page.getByTestId('pro-rx')).toContainText('Nächstes Rezept bis Mi, 30. Dezember');

  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+01:00'));
  await page.reload();
  await expect(page.getByTestId('pro-next')).toContainText('Heute ist der Termin');
  await page.getByTestId('pro-done').click();
  await expect(page.getByTestId('pro-next')).toContainText('Mi, 13. Januar');
});
