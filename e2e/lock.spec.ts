import { expect, test } from '@playwright/test';

test('App-Sperre: einrichten, Code anzeigen, beim Öffnen entsperren, Notfall-Code', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });

  await page.goto('./#/einstellungen');
  await page.getByTestId('lock-enable').click();
  const code = (await page.getByTestId('recovery-code').textContent())!;
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  await page.getByTestId('code-done').click();

  // Neu öffnen → Sperre → Fingerabdruck (virtuell) → App
  await page.reload();
  await expect(page.getByTestId('lock-screen').or(page.getByRole('navigation'))).toBeVisible();
  await expect(page.getByRole('navigation')).toBeVisible();

  // Fingerabdruck-Schlüssel weg (z. B. gelöscht) → nur noch Notfall-Code hilft
  await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
  await page.reload();
  await expect(page.getByTestId('lock-screen')).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await page.getByText('Wiederherstellungscode verwenden').click();
  await page.getByTestId('recovery-input').fill('falsch');
  await page.getByTestId('recovery-submit').click();
  await expect(page.getByText('Der Code stimmt nicht.')).toBeVisible();
  await page.getByTestId('recovery-input').fill(code.toLowerCase());
  await page.getByTestId('recovery-submit').click();
  await expect(page.getByRole('navigation')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('lock-screen')).toHaveCount(0); // Sperre wurde aufgehoben
});
