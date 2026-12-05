// Erzeugt die PNG-Icons aus public/favicon.svg (einmalig/bei Designänderung ausführen).
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const svg = readFileSync('public/favicon.svg', 'utf8');
const maskable = svg.replace('rx="112"', 'rx="0"').replace(/r="150"/g, 'r="120"').replace('M150 300 C 200 250, 312 250, 362 300', 'M171 292 C 211 252, 301 252, 341 292');

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function render(src, size, file) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  writeFileSync(file, await page.locator('svg').screenshot({ omitBackground: true }));
}
await render(svg, 192, 'public/pwa-192.png');
await render(svg, 512, 'public/pwa-512.png');
await render(maskable, 512, 'public/pwa-maskable-512.png');
await render(maskable, 180, 'public/apple-touch-icon.png');
await browser.close();
console.log('Icons erzeugt.');
