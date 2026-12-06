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
  const napro = page.getByTestId('active-episode').getByRole('button', { name: /Naproxen/ });
  await expect(napro).toContainText('Wirkung ergänzen');
  await expect(page.getByTestId('active-episode')).toContainText('5→4'); // Verlauf 5 → 4

  // Wirkung später ergänzen
  await napro.click();
  await expect(page.getByTestId('sheet-intake-edit')).toContainText('500 mg');
  await page.getByTestId('sheet-intake-edit').getByRole('radio', { name: 'gut' }).click();
  await page.getByTestId('sheet-intake-edit').getByRole('button', { name: 'Schließen' }).click();
  await expect(napro).toContainText('gut');

  // Zusammenfassung zeigt Verlauf
  await page.getByTestId('episode-summary').click();
  await expect(page.getByTestId('sheet-episode')).toContainText('Stärkster Wert 5');
  await page.getByTestId('sheet-episode').getByRole('button', { name: 'Schließen' }).click();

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

  // Löschen mit Rückgängig (unter „Angaben ändern“)
  await page.getByTestId('episode-more').click();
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

test('Migräne-Modus: Strahl + Speichern, Episode startet automatisch, Beenden fragt nach', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('migraine-on').click();
  await page.getByTestId('m-pain').click();
  await page.getByTestId('sheet-pain').getByRole('radio', { name: /^7 –/ }).click();
  await page.getByTestId('save-pain').click();
  await expect(page.getByTestId('m-status')).toContainText('Migräne, Tag 1 · zuletzt 7');

  await page.getByTestId('m-meds').click();
  await page.getByTestId('sheet-intake').getByRole('button', { name: 'Eletriptan' }).click();
  await page.getByTestId('m-save').click();
  await expect(page.getByText(/Alles ist gespeichert: Schmerz 7, 1 Medikament/)).toBeVisible();

  // Nach Neustart: gleicher Zustand
  await page.reload();
  await expect(page.getByTestId('m-status')).toContainText('zuletzt 7');

  await page.getByTestId('migraine-off').click();
  await page.getByTestId('exit-keep').click(); // läuft noch
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day');
  await expect(page.getByTestId('active-episode')).toContainText('7');
  await expect(page.getByTestId('active-episode')).toContainText('Eletriptan');
});

test('Nachtragen: „heute hatte ich Migräne“ und eigenes Medikament anlegen', async ({ page }) => {
  await page.goto('./#/journal');
  await page.getByTestId('retro').click();
  await page.getByTestId('sheet-retro').getByRole('radio', { name: /^6 –/ }).click();
  await page.getByTestId('save-retro').click();
  await page.getByRole('navigation').getByRole('button', { name: 'Home' }).click();
  await expect(page.getByTestId('active-episode')).toHaveCount(0); // ist ja schon vorbei
  await page.getByRole('navigation').getByRole('button', { name: 'Journal' }).click();
  await expect(page.getByTestId('stat-days')).toHaveText('1');

  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click();
  await page.getByTestId('add-med').click();
  await page.getByTestId('med-name').fill('Zolmitriptan');
  await page.getByTestId('sheet-med').getByRole('radio', { name: 'Triptan' }).click();
  await page.getByTestId('save-med').click();
  await expect(page.getByRole('button', { name: /Zolmitriptan/ })).toContainText('Triptan');
});

test('Schmerz-Strahl lässt sich durch Tippen auf den Strahl bedienen; „nachts“ wird erklärt', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('start-migraine').click();
  const bar = page.getByTestId('sheet-start').getByRole('slider', { name: 'Schmerzstärke' });
  const box = (await bar.boundingBox())!;
  await page.mouse.click(box.x + box.width * (8.5 / 11), box.y + box.height / 2);
  await expect(bar).toHaveAttribute('aria-valuenow', '8');
  await page.getByTestId('sheet-start').getByRole('radio', { name: /Vormittags/ }).click();
  await expect(page.getByTestId('sheet-start')).not.toContainText('= Nacht von');
  await page.getByTestId('sheet-start').getByRole('radio', { name: /In der Nacht/ }).click();
  await expect(page.getByTestId('sheet-start')).toContainText('= Nacht von');
});

test('Kopfkarte im Migräne-Modus: Stellen antippen, Seite wird abgeleitet', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('migraine-on').click();
  await page.getByTestId('m-head').click();
  const sheet = page.getByTestId('sheet-head');
  await sheet.getByRole('checkbox', { name: 'Schläfe rechts' }).click();
  await sheet.getByRole('tab', { name: /Hinten/ }).click();
  await sheet.getByRole('checkbox', { name: 'Nacken rechts' }).click();
  await expect(sheet).toContainText('Schläfe rechts, Nacken rechts · rechtsseitig');
  await page.getByTestId('save-head').click();
  // Episode wurde gestartet; Ort steht in der Zusammenfassung
  await page.getByTestId('migraine-off').click();
  await page.getByTestId('exit-keep').click();
  await expect(page.getByTestId('active-episode')).toContainText('Schläfe rechts, Nacken rechts · rechtsseitig');
  await page.getByTestId('episode-summary').click();
  await page.getByTestId('edit-head').click();
  await page.getByTestId('sheet-head').getByRole('checkbox', { name: 'Schläfe links' }).click();
  await page.getByTestId('save-head').click();
  await expect(page.getByTestId('sheet-episode')).toContainText('beidseitig');
});

test('Standard ist Migräne; „eher Spannungskopfschmerz“ zählt getrennt', async ({ page }) => {
  await page.goto('./#/journal');
  await page.getByTestId('retro').click();
  await page.getByTestId('sheet-retro').getByText('Eher Spannungskopfschmerz').click();
  await page.getByTestId('save-retro').click();
  await expect(page.getByTestId('stat-days')).toHaveText('0');
  await expect(page.getByTestId('journal-episode')).toContainText('Spannungskopfschmerz');
});

test('Schlafen → Nachthimmel mit nur „wach“ oder „Migräne“ → wach → Tag-Ansicht', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T22:30:00+01:00'));
  await page.goto('./');
  await expect(page.locator('.kicker').first()).toContainText('Samstag');
  await expect(page.getByTestId('wake-up')).toHaveCount(0); // tagsüber nur „schlafen“
  await page.getByTestId('go-to-bed').click();

  // Nachtansicht: Sternenhimmel, keine Navigation, nur zwei Möglichkeiten
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'night');
  await expect(page.getByTestId('night-home')).toContainText('Nacht von Sa auf So');
  await expect(page.getByTestId('night-home')).toContainText('Im Bett seit 22:30');
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByTestId('go-to-bed')).toHaveCount(0);

  // Migräne in der Nacht → Migräne-Modus; beenden → zurück in die Nacht
  await page.clock.setFixedTime(new Date('2026-12-06T03:00:00+01:00'));
  await page.getByTestId('night-migraine').click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'migraine');
  await page.getByTestId('m-pain').click();
  await page.getByTestId('sheet-pain').getByRole('radio', { name: /^6 –/ }).click();
  await page.getByTestId('save-pain').click();
  await page.getByTestId('migraine-off').click();
  await page.getByTestId('exit-keep').click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'night');

  // Morgens: wach → normale Ansicht, Migräne gehört zu Sonntag „In der Nacht“
  await page.clock.setFixedTime(new Date('2026-12-06T07:15:00+01:00'));
  await page.reload();
  await page.getByTestId('wake-up').click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day');
  await expect(page.getByTestId('sleep-status')).toHaveText('Letzte Nacht 8 h 45 min · 22:30–07:15');
  await expect(page.getByTestId('active-episode')).toContainText('Seit Nacht von Sa auf So');

  // Zeiten änderbar
  await page.getByTestId('sleep-status').click();
  await page.getByTestId('sheet-sleep').getByLabel('Ins Bett: Uhrzeit').fill('23:00');
  await page.getByTestId('sheet-sleep').getByLabel('Ins Bett: Uhrzeit').blur();
  await expect(page.getByTestId('sheet-sleep')).toContainText('8 h 15 min');
});

test('„Doch noch nicht schlafen“ bringt die Tag-Ansicht zurück', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('go-to-bed').click();
  await page.getByTestId('not-yet').click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day');
  await expect(page.getByTestId('go-to-bed')).toBeVisible();
});

test('Affirmation: eigener Satz, nur eigene zeigen', async ({ page }) => {
  await page.goto('./#/einstellungen');
  await page.getByTestId('aff-input').fill('Ich bin genug.');
  await page.getByTestId('aff-add').click();
  await page.getByText('Nur meine eigenen Sätze').click();
  await page.getByRole('navigation').getByRole('button', { name: 'Home' }).click();
  await expect(page.getByTestId('affirmation')).toHaveText('Ich bin genug.');
});
