/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// `base` must match the GitHub repository name.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Habits and trading depend on local days and DST: tests always run in Spain's time zone.
    env: { TZ: 'Europe/Madrid' },
  },
  base: '/life-app/',
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    // SheetJS makes the main chunk large. It is downloaded once and precached.
    chunkSizeWarningLimit: 900,
  },
  plugins: [
    react(),
    VitePWA({
      // 'prompt': a new service worker waits until the user accepts the update.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Life App',
        short_name: 'Life',
        description: 'Hábitos, entreno, finanzas y chino en un solo sitio',
        lang: 'es',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#f5f1e9',
        background_color: '#f5f1e9',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // wasm: sql.js for the Anki import, so it works offline too.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2,wasm}'],
        // Push and notification taps (phase 5), added to the generated service worker.
        importScripts: ['push-sw.js'],
      },
    }),
  ],
})
