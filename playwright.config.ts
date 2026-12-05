import { defineConfig, devices } from '@playwright/test';

// Klicktests im Android-Format (Pixel 7) gegen den fertigen Build.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173/mymigi/',
    trace: 'off',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  },
  projects: [{ name: 'android', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4173/mymigi/',
    reuseExistingServer: !process.env.CI,
  },
});
