// Screenshots im Android-Format (Pixel 7) – setzt laufendes `npm run preview` voraus.
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'screenshots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'de-DE', timezoneId: 'Europe/Berlin' });
const page = await ctx.newPage();
const base = 'http://localhost:4173/mymigi/';
await page.goto(base);
await page.waitForSelector('[data-testid="migraine-on"]');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/1-tag-home.png` });
await page.goto(base + '#/einstellungen');
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/3-einstellungen.png` });
await page.goto(base + '#/zyklus');
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/4-zyklus.png` });
await page.goto(base);
await page.click('[data-testid="migraine-on"]');
await page.waitForSelector('[data-testid="migraine-off"]');
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/2-migraene-modus.png` });
await browser.close();
console.log('Screenshots in', out);
