# Life App — rules for Claude

Personal iPhone PWA: habits, training, finance, Chinese study, trading journal.
Reference implementation: `../finance-tracker` (copy and adapt, don't reinvent).
Full spec: `docs/` (decisions, architecture, status).

## Working model
- Work in phases and small steps. **Propose the plan of a phase and wait for OK** before coding it.
- After each step: `npm test`, `npm run lint`, `npm run build`, small English commit, push to `main`, check the deploy succeeds.
- After each phase: update `docs/STATUS.md`, give a short "what to test on the iPhone" list, **wait for OK** before the next phase.
- A missing decision that changes what the user sees → ask. A technical, reversible one → decide, record it in `docs/decisions.md`, continue.
- No new dependency without saying what it's for.
- If something in the spec is impossible or a bad idea (e.g. an iOS limitation), say so with alternatives. Never work around it silently.

## Fixed decisions (ask before changing)
- PWA installed from Safari, GitHub Pages `base: '/life-app/'`, deployed by GitHub Actions on push to `main`. Works offline.
- Strict TypeScript, React, Vite, HashRouter, Dexie + dexie-react-hooks, vite-plugin-pwa (`registerType: 'prompt'`), Vitest + fake-indexeddb, SheetJS vendored (`vendor/xlsx-*.tgz`).
- Data lives only on the phone (IndexedDB). No accounts, no cloud. Only exception: the push Worker, which knows only reminder text + schedule.
- UI in Spanish. Code, comments, docs and commits in English.
- Money: integer cents (EUR; trading in USD cents). Dates: local days `YYYY-MM-DD`.
- Derived values (totals, streaks, balances, records) are computed on the fly, never stored.
- Layers: UI (`src/modules/<module>/pages|components`) → hooks → pure domain (`src/modules/<module>/domain`) / data (`src/data`). Domain logic has tests.
- One Dexie database `life-app`. Every schema change is a new `version(n)`; never edit an existing one. Every new field also goes into the backup (with `schemaVersion`) and the Excel export.
- One JSON backup for the whole app. Restore never overwrites, only adds what is missing.
- Deletes need two taps. No UI error may lose data.
- Out of scope: calendar, email, golf.

## Design
- Palette of the Home logo (phase 7): light = ivory paper `#f5f1e9`, warm near-black ink `#1d1b17`; dark = warm black `#0f0e0c`, cream ink `#f1e8da`; leaf-green accent, gold details, green/red only for money. Public Sans, double accounting underline on totals. One discreet accent per module (icon + chart).
- Every colour is a CSS variable in `src/index.css`; dark values under `:root[data-theme='dark']`. Appearance Automático · Claro · Oscuro in Ajustes.
- Bottom tab bar: Hoy · Hábitos · Entreno · Finanzas · Más. "Más" → Chino, Inversiones, Ajustes.
- Touch targets ≥ 44 px, big buttons in live workout, `inputMode="decimal"` on numbers, iPhone safe areas.
- Short copy that says what happens ("Guardar entreno", not "Enviar"). Empty screens invite action.

## Conventions
- Spanish user-facing routes and labels; English identifiers.
- Module folder: `src/modules/<module>/{domain,pages,components,hooks}`; shared code in `src/shared`, DB in `src/data`.
- Tests in `tests/<module>/*.test.ts`; domain functions take `now`/`today` as parameters so tests are deterministic.
- Pure functions in domain; no Dexie, DOM or `Date.now()` inside domain.
