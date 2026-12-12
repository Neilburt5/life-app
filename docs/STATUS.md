# Status

| Phase | Content | State |
|---|---|---|
| 0 | Repo, PWA, deploy, module structure, tab bar, empty Hoy, Ajustes with global backup and Excel | Done, waiting for iPhone check |
| 1 | Finanzas migrated + import of the old Mis Finanzas backup | Not started |
| 2 | Hábitos (no push) | Not started |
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
