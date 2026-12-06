/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { APP } from './src/config/app.ts';
import pkg from './package.json' with { type: 'json' };

// Pfad, unter dem die App läuft: GitHub Pages = /mymigi/, eigener Host (z. B. Cloudflare Pages) = /
const BASE = process.env.BASE_PATH ?? '/mymigi/';

export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  plugins: [
    preact(),
    {
      name: 'app-name-in-html',
      transformIndexHtml: (html) =>
        html
          .replaceAll('%APP_NAME%', APP.name)
          .replaceAll('%APP_DESCRIPTION%', APP.description)
          .replaceAll('%THEME_COLOR%', APP.themeColorDay),
    },
    VitePWA({
      // Niemals automatisch neu laden – die App fragt („Neue Version – jetzt laden“).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        id: BASE,
        name: APP.name,
        short_name: APP.shortName,
        description: APP.description,
        lang: 'de',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: APP.themeColorDay,
        theme_color: APP.themeColorDay,
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Nur lateinische Schrift-Teilmengen vorab speichern (Deutsch braucht nichts anderes).
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}', '**/*latin*.woff2'],
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['fake-indexeddb/auto'],
  },
});
