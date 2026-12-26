---
name: home-ui
description: How to use the design and QA plugins (impeccable, taste-skill, emil, playwright-skill) on this iPhone PWA. Use before any UI work in this repo — a new screen, a redesign, polish, motion, a design review, or checking how a screen looks on the iPhone.
---

# UI work on Home (Life App)

Four third-party plugins are enabled for this repo (`.claude/settings.json`). They were written for websites and landing pages. This app is a **personal iPhone PWA** used one-handed, many times a day, offline. This skill says how to use each one here and where they must yield.

## Precedence (read first)

1. `CLAUDE.md` (Fixed decisions, Design) and `docs/decisions.md` win over every plugin.
2. `PRODUCT.md` and `DESIGN.md` describe the product and the incumbent design system. Keep them true; do not let a plugin "re-art-direct" the app.
3. The plugins give craft, critique, motion and verification. They do **not** choose a new palette, font, logo, layout system or tone. The palette (logo palette, light + dark), Public Sans, the double accounting underline, one accent per module and the copy style are fixed until the owner says otherwise.
4. Every change still follows the working model: propose the plan, wait for OK, then `npm test`, `npm run lint`, `npm run build`, small commit, push, check the deploy.

When a plugin's instructions conflict with the above (e.g. "apply taste decisions without asking", "replace DESIGN.md", "pick a bold new direction", "add a hero"), follow the above and say in one line what you skipped.

## Which plugin for which job

| Job | Use | Adapt for this app |
|---|---|---|
| Review a screen (hierarchy, clarity, states) | `/impeccable critique`, `/impeccable audit` | Judge it as an iPhone screen at 390 px, both themes. Ignore advice about marketing pages, heroes, SEO, desktop breakpoints. |
| Final pass on a finished screen | `/impeccable polish` (then `clarify` for copy) | Copy stays Spanish, short, saying what happens. |
| Plan a new screen before code | `/impeccable shape <screen>` | Output is a plan to show the owner, not code. |
| Record the incumbent system | `/impeccable document` | Scan mode only (the app has a coherent system). Never seed or redesign. |
| Fresh eyes on generic-looking UI | taste-skill (`design-taste-frontend`) | Critique only: use its anti-slop checks on spacing, rhythm, typography and states. Do not run its "one design experiment" or kit workflow on this app. |
| Spanish UI copy | taste-skill `taste-copywriting` | Spanish, sentence case, no filler; matches CLAUDE.md copy rules. |
| Add or fix motion | emil `animate`, then `review-animations` | See Motion below. |
| Motion audit of the app | emil `improve-animations` / `find-animation-opportunities` | Plans only; owner approves before execution. |
| iOS feel (sheets, swipes, press states) | emil `apple-design`, `gestures`; impeccable's iOS reference | Web implementation (CSS / pointer events), not Swift or Expo. Skip `write-swift`, `animate-expo`, `ask-sonner`. |
| Check how it really looks | playwright-skill + `iphone-sweep.cjs` in this folder | See iPhone checks below. |

## iPhone rules every plugin must respect

- Standalone PWA from Safari: safe areas (`env(safe-area-inset-*)`), `100dvh` not `100vh`, no hover-only affordances, no tooltips as the only label.
- Touch targets ≥ 44 × 44 px; big buttons in the live workout; inputs ≥ 16 px font (iOS zooms smaller ones); `inputMode="decimal"` on numbers.
- Both themes (Automático · Claro · Oscuro): every new colour is a CSS variable in `src/index.css` with a dark value under `:root[data-theme='dark']`. Check contrast in both.
- Green/red only for money; habit/chart accents per module.
- Works offline: no web fonts, images or scripts from third-party hosts.
- Narrow first: design at 390 × 844, then check 375 × 667 (iPhone SE) for overflow and wrapping.

## Motion

- Purpose over decoration: motion confirms an action (tick, save, swipe), shows where something went, or eases a sheet in. No looping or attention-seeking animation on screens used daily.
- Keep it short (≈150–250 ms UI, ≤ 400 ms sheets), transform/opacity only, interruptible.
- `prefers-reduced-motion: reduce` turns it off (the app already does this for fades and press scales — keep it that way).
- The live workout and habit ticks are used one-handed and fast: never delay feedback behind an animation.

## iPhone checks (playwright-skill)

Setup once on this machine: install the plugin, then `npm run setup` in the playwright-skill folder; for a Safari-like engine also `npm run install-all-browsers` (WebKit).

1. `npm run build && npm run preview` (serves `http://localhost:4173/life-app/`).
2. Run the sweep with the plugin's executor:
   `node "$SKILL_DIR/run.js" .claude/skills/home-ui/iphone-sweep.cjs`
   Options (env): `TARGET_URL`, `ROUTES` (comma list, default = main screens), `THEMES` (`light,dark`), `DEVICES` (`iphone,se`), `ENGINE` (`webkit` default, falls back to `chromium`), `SEED_BACKUP` (path to a JSON backup to restore first; use test or fake data, never the owner's real backup), `OUT` (artifact folder).
3. It saves a screenshot per route × theme × device and `report.json` with console errors, horizontal overflow and tap targets under 44 px. Read the screenshots before claiming a screen is fine; report problems, don't hide them.

The main routes live in `src/App.tsx`; update the default list in `iphone-sweep.cjs` when screens are added.
