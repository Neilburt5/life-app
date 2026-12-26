/// <reference types="vitest/config" />
import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Chinese stroke data (phase 13, T77): hanzi-writer-data's JSON files, unmodified, served from the
 * app's own site at /life-app/strokes/<char>.json with ARPHICPL.TXT beside them (Arphic Public
 * License, section 1). Copied at build time, never committed, never precached (fetched per
 * character and cached in Dexie).
 */
function strokesPlugin(): Plugin {
  const src = resolve('node_modules/hanzi-writer-data')
  const wanted = (f: string) => (f.endsWith('.json') && f !== 'package.json') || f === 'ARPHICPL.TXT'
  let outDir = resolve('dist')
  return {
    name: 'life-app-strokes',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use('/life-app/strokes/', (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0].replace(/^\//, ''))
        if (name.includes('/') || name.includes('\\') || !wanted(name)) return next()
        const file = join(src, name)
        if (!existsSync(file)) {
          res.statusCode = 404
          return res.end()
        }
        res.setHeader('Content-Type', name.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8')
        createReadStream(file).pipe(res)
      })
    },
    closeBundle() {
      const dest = join(outDir, 'strokes')
      mkdirSync(dest, { recursive: true })
      for (const f of readdirSync(src)) if (wanted(f)) copyFileSync(join(src, f), join(dest, f))
    },
  }
}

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
    strokesPlugin(),
    VitePWA({
      // 'prompt': a new service worker waits until the user accepts the update.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Home',
        short_name: 'Home',
        description: 'Hábitos, entreno, finanzas y chino en un solo sitio',
        lang: 'es',
        display: 'standalone',
        // 'any': the iPad uses both orientations (T89); the layout follows the window.
        orientation: 'any',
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
