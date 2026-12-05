import { expect, test } from '@playwright/test';

test('Migräne starten → Schmerz → Medikament → Wirkung später → beenden → Journal', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('start-migraine').click();
  await page.getByTestId('sheet-start').getByRole('radio', { name: 'Vormittags' }).click();
  await page.getByTestId('sheet-start').getByRole('radio', { name: /^5 –/ }).click();
  await page.getByTestId('save-start').click();
  await expect(page.getByTestId('active-episode')).toContainText('Migräne · Tag 1');
  await expect(page.getByTestId('active-episode')).toContainText('vormittags');

  // Mittlerer Schmerz: KEINE Frage nach dem Migräne-Modus
  await page.getByTestId('add-pain').click();
  await page.getByTestId('sheet-pain').getByRole('radio', { name: /^4 –/ }).click();
  await page.getByTestId('save-pain').click();
  await expect(page.getByText('In den Migräne-Modus wechseln?')).toHaveCount(0);

  // Medikament
  await page.getByTestId('add-intake').click();
  await page.getByTestId('sheet-intake').getByRole('radio', { name: 'Naproxen' }).click();
  await page.getByTestId('sheet-intake').getByPlaceholder('z. B. 500 mg').fill('500 mg');
  await page.getByTestId('save-intake').click();
  await expect(page.getByRole('button', { name: /Naproxen · 500 mg/ })).toBeVisible();

  // Wirkung später ergänzen
  await page.getByRole('button', { name: /Naproxen · 500 mg/ }).click();
  await page.getByTestId('sheet-intake-edit').getByRole('radio', { name: 'gut' }).click();
  await page.getByTestId('sheet-intake-edit').getByRole('button', { name: 'Schließen' }).click();
  await expect(page.getByRole('button', { name: /Naproxen · 500 mg/ })).toContainText('gut');

  // Beenden
  await page.getByTestId('end-episode').click();
  await page.getByTestId('save-end').click();
  await expect(page.getByTestId('active-episode')).toHaveCount(0);

  // Journal: 1 Attacke, 1 Migränetag; Details nachtragbar
  await page.getByRole('navigation').getByRole('button', { name: 'Journal' }).click();
  await expect(page.getByTestId('stat-attacks')).toHaveText('1');
  await expect(page.getByTestId('stat-days')).toHaveText('1');
  await expect(page.getByTestId('journal-episode')).toContainText('stärkster Wert 5');
  await page.getByTestId('journal-episode').click();
  await page.getByTestId('sheet-episode').getByLabel('Notizen').fill('Nach dem Sport');
  await page.waitForTimeout(600); // speichert automatisch beim Tippen
  await page.reload();
  await page.getByTestId('journal-episode').click();
  await expect(page.getByTestId('sheet-episode').getByLabel('Notizen')).toHaveValue('Nach dem Sport');

  // Löschen mit Rückgängig
  await page.getByTestId('sheet-episode').getByRole('button', { name: 'Episode löschen' }).click();
  await expect(page.getByTestId('journal-episode')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByTestId('journal-episode')).toHaveCount(1);
});

test('Starker Schmerz FRAGT nach dem Migräne-Modus, wechselt aber nie selbst', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('start-migraine').click();
  await page.getByTestId('save-start').click();
  await page.getByTestId('add-pain').click();
  await page.getByTestId('sheet-pain').getByRole('radio', { name: /^8 –/ }).click();
  await page.getByTestId('save-pain').click();
  await expect(page.getByText('In den Migräne-Modus wechseln?')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day');
  await page.getByRole('button', { name: 'Nein, danke' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day');
});

test('Migräne-Modus: ein Tipp genügt, Episode startet automatisch, Beenden fragt nach', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('migraine-on').click();
  await page.getByTestId('m-pain').click();
  await page.getByTestId('sheet-pain').getByRole('radio', { name: /^7 –/ }).click(); // speichert sofort
  await expect(page.getByTestId('m-status')).toContainText('Migräne, Tag 1 · zuletzt 7');

  await page.getByTestId('m-meds').click();
  await page.getByTestId('sheet-intake').getByRole('button', { name: 'Sumatriptan' }).click();
  await page.getByTestId('m-save').click();
  await expect(page.getByText(/Alles ist gespeichert: Schmerz 7, 1 Medikament/)).toBeVisible();

  // Nach Neustart: gleicher Zustand
  await page.reload();
  await expect(page.getByTestId('m-status')).toContainText('zuletzt 7');

  await page.getByTestId('migraine-off').click();
  await page.getByTestId('exit-keep').click(); // läuft noch
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day');
  await expect(page.getByTestId('active-episode')).toContainText('stärkster Wert 7');
});

test('Nachtragen: „heute hatte ich Migräne“ und eigenes Medikament anlegen', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('retro').click();
  await page.getByTestId('sheet-retro').getByRole('radio', { name: /^6 –/ }).click();
  await page.getByTestId('save-retro').click();
  await expect(page.getByTestId('active-episode')).toHaveCount(0); // ist ja schon vorbei
  await page.getByRole('navigation').getByRole('button', { name: 'Journal' }).click();
  await expect(page.getByTestId('stat-days')).toHaveText('1');

  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click();
  await page.getByTestId('add-med').click();
  await page.getByTestId('med-name').fill('Eletriptan');
  await page.getByTestId('sheet-med').getByRole('radio', { name: 'Triptan' }).click();
  await page.getByTestId('save-med').click();
  await expect(page.getByRole('button', { name: /Eletriptan/ })).toContainText('Triptan');
});
