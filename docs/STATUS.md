# Status

| Phase | Content | State |
|---|---|---|
| 0 | Repo, PWA, deploy, module structure, tab bar, empty Hoy, Ajustes with global backup and Excel | Done |
| 1 | Finanzas migrated + import of the old Mis Finanzas backup | Done (confirmed on iPhone) |
| 2 | Hábitos (no push) | Done, waiting for iPhone check |
| 3 | Entreno, comidas, progreso | Not started |
| 4 | Chino with Anki import | Not started |
| 5 | Push reminders (Cloudflare Worker) | Not started |
| 6 | Inversiones (day-trader-skill import, stats, link with Finanzas) | Not started |

Live: https://neilburt5.github.io/life-app/

## Phase 0 — done (2026-12-12)
- [x] Step 0: CLAUDE.md, docs/decisions.md, docs/architecture.md, docs/STATUS.md
- [x] Vite + React + strict TS, PWA (prompt updates, offline), GitHub Pages deploy via Actions
- [x] Icon set (habit ring + double underline), finance-tracker visual language, module accents
- [x] Tab bar Hoy · Hábitos · Entreno · Finanzas · Más; placeholders for future modules
- [x] Dexie `life-app` v1 (`meta`), persistent storage request and status
- [x] Global JSON backup (module registry, additive restore) and Excel export (INFO + module sheets)
- [x] Backup reminder on Hoy (≥10 records, never or >30 days)
- [x] 21 tests

## Phase 1 — done (2026-12-12)
- [x] finance-tracker code moved to `src/modules/finance` (domain, repository, hooks, components, pages) without behaviour changes
- [x] Dexie v2 with prefixed finance tables; finance in the global backup (schemaVersion 2) and Excel
- [x] Finanzas tab: Resumen · Movimientos · Suscripciones · Patrimonio switcher and floating "+"
- [x] Ajustes → "Importar copia de Mis Finanzas" (finance-tracker schemaVersion 1 and 2, merchant rules included) and Apple Pay import
- [x] Hoy: this month's spending and savings
- [x] finance-tracker tests ported and adapted; 78 tests
- [x] Owner confirmed the migration on the iPhone (2026-12-12); the old app may be retired

## Phase 2 — done (2026-12-12)
- [x] Dexie v3: `habits`, `habitLogs`; in the global backup (schemaVersion 3) and Excel (HÁBITOS, REGISTRO HÁBITOS)
- [x] Domain with tests: due days, quantities, streaks in days (daily, weekdays, X per week), 30-day %, calendar states, DST (Europe/Madrid)
- [x] Hábitos tab: today's habits by expected time with one-tap check / +step / −, other days, archived
- [x] Form: name, emoji, colour, yes/no or quantity, frequency, expected time, reminders (stored, not sent), start date; archive, two-tap delete
- [x] Detail: current/best streak, 30-day %, 4-month calendar, edit any past day
- [x] Hoy: every habit due today, done and pending, markable
- [x] 112 tests
