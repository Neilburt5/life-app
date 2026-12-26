# Life App — rules for Claude

Personal iPhone PWA **"Home"**: habits, training (with nutrition), finance, Chinese study, iPhone Health data (via Shortcuts), weekly summary, trading journal.
Reference implementation: `../finance-tracker` (copy and adapt, don't reinvent).
Full spec: `docs/prompt.md` (owner's brief, Spanish, source of truth for features) + `docs/decisions.md` (later owner decisions win over the brief), `docs/architecture.md`, `docs/STATUS.md`.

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
- Data lives only on the phone (IndexedDB). No accounts, no cloud. Exceptions: the push Worker (reminder text + schedule) and, when activated in Ajustes → Widget, the Hoy summary on the sync Worker (`sync-worker/`, totals only, T75) and, when activated in Ajustes → Sincronizar, end-to-end encrypted sync between the owner's devices on the same Worker (ciphertext only, key never leaves the devices, T92).
- UI in Spanish. Code, comments, docs and commits in English.
- Money: integer cents (EUR; trading in USD cents). Dates: local days `YYYY-MM-DD`.
- Derived values (totals, streaks, balances, records) are computed on the fly, never stored.
- Layers: UI (`src/modules/<module>/pages|components`) → hooks → pure domain (`src/modules/<module>/domain`) / data (`src/data`). Domain logic has tests.
- One Dexie database `life-app`. Every schema change is a new `version(n)`; never edit an existing one. Every new field also goes into the backup (with `schemaVersion`) and the Excel export.
- One JSON backup for the whole app. Restore never overwrites, only adds what is missing.
- Deletes need two taps. No UI error may lose data.
- Out of scope: calendar, email, golf (golf stays in its own app).
- Inversiones never talks to a broker or sends orders: it only imports day-trader-skill files (D11).

## Cross-module features (each module plugs in its own part)
- **Habit sources:** a habit can be linked to a source that ticks it automatically (training done, Chinese reviews finished, finance entry today, meals with kcal, steps ≥ N). One shared mechanism; each module adds its source. Manual untick always wins.
- **Tu semana:** weekly summary; each module adds a block compared with the previous week (↑/↓), hidden when the module has no data.
- **File imports from iOS Shortcuts** (Apple Pay, Health) share one pattern: a text file in iCloud Drive, a flexible date reader, last line wins, in-app step-by-step instructions with "¿No funciona?".
- **Licences:** before adding a dependency or bundled data (e.g. Hanzi Writer + Make Me a Hanzi stroke data), check its licence, record it in decisions.md and ask if it imposes conditions.

## Design
- Palette of the Home logo (phase 7): light = ivory paper `#f5f1e9`, warm near-black ink `#1d1b17`; dark = warm black `#0f0e0c`, cream ink `#f1e8da`; leaf-green accent, gold details, green/red only for money. Public Sans, double accounting underline on totals. One discreet accent per module (icon + chart).
- Every colour is a CSS variable in `src/index.css`; dark values under `:root[data-theme='dark']`. Appearance Automático · Claro · Oscuro in Ajustes.
- Bottom tab bar: Hoy · Hábitos · Entreno · Finanzas · Más. "Más" → Chino, Inversiones, Ajustes.
- Touch targets ≥ 44 px, big buttons in live workout, `inputMode="decimal"` on numbers, iPhone safe areas.
- Short copy that says what happens ("Guardar entreno", not "Enviar"). Empty screens invite action.

## Design & QA plugins
- Enabled for this repo in `.claude/settings.json`: impeccable, taste-skill, emil (Emil Kowalski), playwright-skill. Third-party, installed per machine (T79).
- Before any UI work, load the project skill **home-ui** (`.claude/skills/home-ui/SKILL.md`): it says how each plugin applies to this iPhone PWA and that this file, `docs/decisions.md`, `PRODUCT.md` and `DESIGN.md` win over any plugin.
- Check screens with `.claude/skills/home-ui/iphone-sweep.cjs` (playwright-skill executor): iPhone and SE sizes, light and dark, overflow and tap-target report.

## Conventions
- Spanish user-facing routes and labels; English identifiers.
- Module folder: `src/modules/<module>/{domain,pages,components,hooks}`; shared code in `src/shared`, DB in `src/data`.
- Tests in `tests/<module>/*.test.ts`; domain functions take `now`/`today` as parameters so tests are deterministic.
- Pure functions in domain; no Dexie, DOM or `Date.now()` inside domain.
