# Status

| Phase | Content | State |
|---|---|---|
| 0 | Repo, PWA, deploy, module structure, tab bar, empty Hoy, Ajustes with global backup and Excel | Done |
| 1 | Finanzas migrated + import of the old Mis Finanzas backup | Done (confirmed on iPhone) |
| 2 | Hábitos (no push) | Done (confirmed on iPhone) |
| 3 | Entreno, comidas, progreso | Done (confirmed on iPhone) |
| 4 | Chino with Anki import | Done (confirmed on iPhone) |
| 5 | Push reminders (Cloudflare Worker) | Done (confirmed on iPhone) |
| 6 | Inversiones (day-trader-skill import, stats, link with Finanzas) | Done, checked on the iPhone |
| 7 | Design: Home logo palette, dark mode, new icon and name, polish | Done, checked on the iPhone |
| 8 | Nutrición: kcal and protein in meals, Mis comidas, daily goal, maintenance estimate | Done (confirmed on iPhone) |
| 9 | Habits that tick themselves (sources) + "límite" habits (screen time, typed by hand) + reminder opens the habit | Done (confirmed on iPhone) |
| 10 | Inversiones v2 (portfolio.json, R from max loss, events, manual trades, rate per trade, periods, drawdown, discipline, notes) | Done, checked on the iPhone |
| 11 | Salud via Shortcuts (steps, sleep, resting pulse, kcal), sleep ↔ performance, steps habit | Done, checked on the iPhone |
| 12 | Tu semana + Sunday push | Done, checked on the iPhone |
| 13 | Chino: stroke-order writing, "origen" field | Done, checked on the iPhone |
| 14 | Widget: Hoy summary published to a read-only Cloudflare Worker endpoint (`sync-worker/`) for an iPhone widget; brief in `docs/widget-brief.md` | Done, Worker deployed; checked on the iPhone |
| 15 | UI polish from the iPhone sweep + `/impeccable audit` (15/20): touch targets, inputs, notices, money sign, lazy SheetJS | Done, checked on the iPhone |
| 16 | Motion (press, sliding indicators, slides, counters, morphing icons, undo, sorting, drag) + Finanzas bento with glass, mesh and parallax ledger; glass and drawn backdrops in every section | Done, checked on the iPhone |
| 17 | Widget on the iPad: extra-large layout, iPad steps in Ajustes | Done, checked on the iPad |
| 18 | Two layouts: iPhone "pocket" (everything, ordered for quick capture) and iPad extended (sidebar, multi-column, list + detail) | Done, checked on the iPhone and iPad |
| 19 | Sync iPhone ↔ iPad, end-to-end encrypted through the owner's Worker; no photos | Done, checked on the iPhone and iPad |
| 20 | Guitar (iPad only): chord library, change practice with metronome, progress | Done, checked on the iPad |

Order from here (owner left it to Claude, 2026-12-17): 14 before 13 (the widget is daily use; 13 needs licence checks first).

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
- [x] Owner confirmed on the iPhone (2026-12-13)

## Phase 3 — done (2026-12-13)
Owner choices: routines with weekdays (Hoy proposes them), normal + drop sets, rest timer with beep.
- [x] Step 1: Dexie v4 (exercises, routines, workouts, bodyWeights) in the backup (schemaVersion 4); library of ~100 exercises; units, Epley, volume, records, last time, progress, 7-day average, live-workout operations; tests
- [x] Step 2: exercise library (search, muscle filter, own exercises: archive if used), routines (weekdays, normal/drop sets, targets, rest, reorder, duplicate), exercise picker with quick create
- [x] Step 3: live workout (from a routine or empty; "last time" per set, one tap to copy it; ✓ starts the rest timer with beep; add/remove/reorder exercises and sets; draft saved on every change; finish screen with duration, volume, records and "update the routine")
- [x] Step 4: history by month with records count, workout detail (sets, records), edit (name, date, start time, minutes, exercises, sets), two-tap delete
- [x] Step 5: Progreso: body weight (one per day, edit/delete, last / 7-day average / 30-day change, chart 3 m · 1 y · all) and per-exercise progress (bests, 1RM + heaviest weight chart, sessions); hand-made SVG chart with legend, end labels, tap crosshair and table view
- [x] Step 6: progress photos (camera or library, resized to 1080 px JPEG 0.8, Blob in Dexie v5; date and note editable; compare two side by side); backup carries photos as data URLs (TableSpec toBackup/fromBackup), Excel leaves them out
- [x] Step 7: Comidas: day switcher, meals by time (type guessed from the hour), text + optional photo, edit/delete
- [x] Step 8: backup with photos (size shown; "Preparar copia con fotos" then a fresh tap to share, or "Guardar copia sin fotos"), Excel sheets ENTRENOS, SERIES, EJERCICIOS, RUTINAS, PESO CORPORAL, COMIDAS; Hoy card (workout in progress, today's routines with Empezar, last workout)
- [x] 173 tests
- [x] Owner confirmed on the iPhone (2026-12-13)

## Phase 4 — done (2026-12-13)
Owner choices: tone colours option a (1 blue, 2 orange, 3 violet, 4 dark brown, neutral grey; no green/red); defaults 20 new / 200 reviews per deck and day, retention 90 %, both directions for new decks, imported Anki decks hanzi → significado only.
- [x] Step 1: Dexie v6 (zhDecks, zhNotes, zhCards, zhReviews) in the backup (schemaVersion 6) and Excel (MAZOS, NOTAS, TARJETAS, REPASOS); two cards per note; FSRS via ts-fsrs; daily queue with per-deck limits and sibling burying; stats (today, streak, states, 7-day forecast); tone parsing; tests
- [x] Step 2: Estudiar overview with today's counts, Mazos (decks, search over all notes), deck settings (limits, directions, two-tap delete), deck notes with search, quick note entry (pinyin suggested by pinyin-pro, tone-coloured preview, deck and tags kept, duplicate warning)
- [x] Step 3: study screen (show answer, Otra vez / Difícil / Bien / Fácil with intervals, undo, read aloud zh-CN with optional autoplay, hide pinyin option), Estudiar buttons, Hoy card
- [x] Step 4: Estadísticas (deck filter, today, streak, cards by state, next 7 days and last 30 days as column charts with table view)
- [x] Step 5: Anki import (.apkg/.colpkg: anki2, anki21, anki21b), field mapping per note type, destination deck(s), progress kept, duplicates skipped, pinyin generated when missing
- [x] Step 6: docs; Chino pages lazy-loaded
- [x] 209 tests
- [x] Owner confirmed on the iPhone (2026-12-13)

## Phase 5 — done (2026-12-13)
Owner choices: skip reminders already done (habit done today, weekly quota met, no Chino cards left, recent backup); habits + daily Chino + backup reminders; texts emoji + name.
- [x] Step 1: Worker `server/` (Cloudflare, free plan): Web Push (RFC 8291) and VAPID (RFC 8292) with WebCrypto, checked against the RFC example; per-minute cron in the device's time zone; token-protected device API; one KV key; tests
- [x] Step 2: app: Ajustes → Avisos (enable from a tap, test, disable, Chino and backup reminders with time), background sync of reminders and skips, service worker shows notifications and opens the app
- [x] Step 3: deployed: https://life-app-push.life-app-push.workers.dev (KV `STATE`, secret `VAPID_PRIVATE_JWK`); end-to-end test push accepted by a real push service
- [x] 223 tests
- [x] Owner confirmed on the iPhone (2026-12-13)

## Phase 6 — done (2026-12-13), checked on the iPhone
Owner choices: real account into Finanzas → Patrimonio with a typed USD→EUR rate (paper never); Hoy card on days with closed trades; sections Diario · Estadísticas · Importar.
- [x] Step 1: Dexie v7 (tradeFills, tradePlans) in the backup (schemaVersion 7) and Excel (OPERACIONES, EJECUCIONES, PLANES); reading broker.json / plan.json / timemachine.json; trades flat to flat, R from the plan, stats; tests
- [x] Step 2: Importar (several files at once, account pre-selected from the file, only adds), Diario and Estadísticas with the Paper | Real switch; Inversiones active in Más
- [x] Step 3: real account → Finanzas (Patrimonio), Hoy card
- [x] 240 tests
- [x] Owner check on the iPhone


## Phase 7 — done (2026-12-13), checked on the iPhone
Owner choices: the logo's palette (warm black, cream, leaf green, gold) in light and dark; app renamed "Home"; icon = house mark without the word; polish of tabs and lists, buttons and cards, numbers and charts, fine details.
- [x] Step 1: design audit with screenshots of 24 screens on demo data
- [x] Step 2: every colour a CSS variable; charts take `var(--chart-*)`
- [x] Step 3: new palette, dark theme, Ajustes → Apariencia (Automático · Claro · Oscuro), status-bar colour, applied before first paint
- [x] Step 4: polish (tabs, Movimientos in one card, buttons, cards, chevrons, wrapping, figures, chart labels, motion)
- [x] Step 5: name "Home", icons from the logo (`scripts/make-icons.ps1`), favicon, logo in Ajustes
- [x] 244 tests
- [x] Owner check on the iPhone

## Phase 8 — done (2026-12-14)
Owner choices: only days marked "Día completo" count in the estimate; paces lose 0.25/0.5/0.75, gain 0.25/0.5 kg per week.
- [x] Step 1: Dexie v8 (meals.kcal/proteinG, savedMeals, nutritionDays, nutritionSettings), backup v8, Excel (COMIDAS columns, MIS COMIDAS, DÍAS COMPLETOS, OBJETIVOS)
- [x] Step 2: day totals, weight trend (EMA), maintenance estimate, suggested kcal; synthetic-series tests
- [x] Step 3: kcal and protein in the meal form, Mis comidas (one tap, sorted by use, edit/delete), "Guardar como habitual"
- [x] Step 4: Comidas shows the day against the goals and the "Día completo" mark; Hoy card
- [x] Step 5: Gasto y objetivo (estimate or what is missing, 90-day history, goal and pace, suggested kcal, daily goals)
- [x] 273 tests; Gasto y objetivo got its own row in Comidas and Progreso after the owner could not find it
- [x] Owner confirmed on the iPhone (2026-12-14)

## Phase 9 — done (2026-12-13)
Owner choice: a limit day with nothing logged is "sin apuntar" (grey): no streak change, counts against the %, can be filled in later (b).
- [x] Step 1: Dexie v9 / backup v9: `habits.source`, kind `limit`; Excel "Tipo" Límite and "Se marca solo con" (T67)
- [x] Step 2: source rules as effective values, manual untick wins (stored 0), limit rules for done / over / unlogged, streaks, % and calendar (T68)
- [x] Step 3: form: Límite in hours + minutes (or another unit), "Se marca solo con…" (Entreno with routine, Chino, Finanzas, N comidas con kcal)
- [x] Step 4: lists, Hoy and detail: "Apuntar" button and editor for limits, ✕ and grey cells in the calendar, "Automático" tag, source line in the detail
- [x] Step 5: a habit reminder opens the habit; automatic habits done today and limits logged today stay quiet (no Worker change)
- [x] 292 tests
- [x] Owner confirmed on the iPhone (2026-12-13)

## Phase 10 — done (2026-12-13), checked on the iPhone
Owner choice: Finanzas shows the last real portfolio.json (cash + shares at cost) at its import rate (a).
- [x] Step 1: Dexie v10 / backup v10: fills source + rate, tradeDecisions, tradeNotes, tradePortfolios, tradeSettings; Excel EVENTOS, CARTERA, new OPERACIONES columns (T69)
- [x] Step 2: import broker.json decisions (approvals with max loss, events), portfolio.json, EUR/USD rate at import (pre-filled with the last one)
- [x] Step 3: R from the approved max loss (plan as fallback), New York ↔ Madrid by rule, periods, max drawdown, discipline (T70)
- [x] Step 4: Diario: Madrid times, USD + EUR, manual trades (add, close, delete), trade screen with note, setup, own rate and max loss, events list
- [x] Step 5: Estadísticas: Semana · Mes · Todo with ‹ ›, EUR total, max drawdown, Disciplina panel, editable limits (5 $ / 15 $ / 3, 09:45–15:30 New York)
- [x] Step 6: "Trading (real)" in Finanzas from the last real portfolio.json, updated on each import (T71)
- [x] 316 tests
- [x] Owner check on the iPhone

## Phase 11 — done (2026-12-13), checked on the iPhone
Owner: built the shortcut with steps only (sleep, pulse and kcal were hard to set up and matter less); the screen hides measures that never arrive.
- [x] Step 1: Dexie v11 / backup v11: `healthDays`; Excel SALUD; habit source "pasos ≥ N" (T72)
- [x] Step 2: salud.txt reader (shared Shortcuts date/line reader with Apple Pay; last line of a day wins; flexible numbers and sleep units) and import that updates only the days in the file
- [x] Step 3: Entreno → Salud: 7-day averages vs the week before, steps / sleep / resting pulse charts (30 or 90 days), import button, shortcut steps action by action and "¿No funciona?" (T73)
- [x] Step 4: a workout shows the night's sleep; Salud compares workouts after ≥ 7 h with the rest (volume, length, records)
- [x] Step 5: steps habit (form chip "Pasos", ticks itself from the imported steps)
- [x] 334 tests
- [x] Owner check on the iPhone

## Phase 20 — done (2026-12-26), checked on the iPad
- [x] Chord library built from theory (84 chords, open and barre voicings), checked by tests; chord boxes with fingers and the root in colour; strum sound (T93)
- [x] Practicar: pick 2–4 chords, rounds of changes with lead-in, optional metronome that lights the chord to play, count and records per set
- [x] Progreso: streak, chart of the best changes per minute per day, rounds with two-tap delete and undo
- [x] Habit source "Guitarra", Tu semana block, backup v13, Excel GUITARRA, sync; iPad side bar and Más on the iPad
- [x] 449 tests; sweeps at iPad 820 × 1180 and 1180 × 820 and iPhone 390 px, light and dark: no overflow, no console errors; a full round driven in the browser
- [x] Owner check on the iPad (2026-12-26)

## Phase 19 — done (2026-12-26), checked on the iPhone and iPad
- [x] Worker: encrypted change log in D1 (`/v/<vault>`), deployed to the owner's account; local and remote smoke tests, test data removed
- [x] App: change tracking (DB version 14), hybrid clock, AES-GCM batches, last-write-wins merge, Ajustes → Sincronizar with pairing code (T92)
- [x] 431 tests (two devices against an in-memory vault: pairing, merge, edits, deletes, ciphertext only, offline); end-to-end in two browsers against the real Worker
- [x] Owner check on the iPhone and the iPad (2026-12-26)

## Phase 18 — done (2026-12-26), checked on the iPhone and iPad
- [x] Step 1: layout by the window; iPad side bar (rail of icons upright), hubs in two columns, Finanzas bento in four, forms in a 720 px column, fixed bars over the content (T89)
- [x] Step 2: list and detail side by side on the iPad on its side: Movimientos, Historial, Mazos, Inversiones (T90)
- [x] Step 3: pocket iPhone: analysis and import screens as rows of their section, quick capture on Hoy, device-aware copy (T91)
- [x] 415 tests; sweeps at iPhone 390 px, iPad 820 × 1180 and 1180 × 820, light and dark: no overflow, no console errors
- [x] Owner check on the iPhone and the iPad (2026-12-26)

## Phase 17 — done (2026-12-26), checked on the iPad
- [x] Extra-large widget (iPad only): three columns, every habit with its time, workout, kcal and protein vs goal, Chinese split, spending with budget and income; iPad preview is extra-large (T88)
- [x] Ajustes → Widget: "Poner el widget en el iPad", and the unactivated screen says not to activate on the iPad
- [x] 415 tests (Scriptable fake: extra-large, iPad preview)
- [x] Owner check on the iPad (2026-12-26)

## Phase 16 — done (2026-12-26), checked on the iPhone
Owner's choices: new look in Finanzas first, own line drawings, deletes keep two taps + Deshacer, counters also on open (T81).
- [x] Step 1: one press style; tab bar, section and segmented markers slide; push/pop and previous/next period slide (View Transitions); study card slides on grading (T81)
- [x] Step 2: Deshacer after every delete via a Dexie change journal, and for sets/exercises in the live workout (T82); rolling totals and morphing icons (T83)
- [x] Step 3: gliding reorder in routines, routine form and live workout; drag the routine list by its handle (T84)
- [x] Step 4: Finanzas bento with glass tiles over a gradient mesh and a parallax ledger drawing; tiles expand into their screen; the + opens a menu (T85)
- [x] 411 tests
- [x] Owner check on the iPhone (2026-12-26)
- [x] Owner: glass goes to the other sections. Every section has its own drawing and tint (T86)
- [x] 413 tests

## Phase 15 — done (2026-12-26), checked on the iPhone
Audit: iPhone 13 viewport, light + dark, 29 screens with the demo backup (playwright-skill); `/impeccable audit` by hand (its binary detector not run): 15/20. Owner approved the plan (T80).
- [x] P1: Escribir no longer overflows (styled input + Practicar); Widget URL input styled; touch areas ≥ 44 px (chips, Volver, arrows, links, summaries, reorder; small pills keep 36 px with a 44 px hit area)
- [x] P2: true minus "−" in all money; "Listo para usar sin conexión" closes after 4 s (it hid the study buttons); Tu semana training block spaced; routine list with quiet Empezar and days on their own line; SheetJS loaded only on export (main chunk 995 → 667 KB)
- [x] P3: letter headers in the exercise library; the writing canvas recolours when light/dark changes
- [x] 400 tests
- [x] Owner check on the iPhone

## Phase 13 — done (2026-12-18), checked on the iPhone
Owner choices: stroke data served from the app's own site; origin as free text; Arphic licence condition accepted (T77).
- [x] Step 1: note "origen" (Dexie v12 / backup v12, form with suggestions, search, list, Excel, Anki = "Anki")
- [x] Step 2: hanzi-writer + stroke data copied to `/life-app/strokes/` at build with ARPHICPL.TXT, Dexie v13 cache, prefetch of the notes' characters (T77)
- [x] Step 3: Chino → Escribir: Ver · Con guía · Sin guía, from a note or any typed characters; credits and licence linked
- [x] Step 4: optional "Escribir el hanzi" card per deck with a suggested grade (T78)
- [x] 397 tests
- [x] Owner check on the iPhone

## Phase 14 — done (2026-12-17); the owner deploys the Worker, then checks on the iPhone
- [x] Step 1: `buildSummary` (pure, reuses Hoy's functions) and the shared shape/check `sync-worker/src/protocol.ts`; under 8 KB (T75)
- [x] Step 2: `sync-worker/` Worker (PUT/GET/DELETE `/s/<id>`, KV, secret hash, 8 KB, 1 write/s, CORS on writes, 405) with README; checked on local workerd (`wrangler dev`)
- [x] Step 3: Ajustes → Widget (Worker URL, Activar, read URL to copy, preview, last upload, Desactivar y borrar) and `WidgetSync` in the shell (2 s debounce, open/resume, midnight, offline pending)
- [x] Step 5: the widget itself in Scriptable (`widget/home-widget.js`; small, medium, large, lock screen), copied from Ajustes → Widget with step-by-step instructions and "¿No funciona?" (T76)
- [x] 382 tests
- [x] Worker deployed (2026-12-18): https://life-app-sync.life-app-push.workers.dev (KV `SUMMARIES`)
- [x] Owner activates it on the iPhone
- [x] Owner check on the iPhone

## Phase 12 — done (2026-12-17), checked on the iPhone
- [x] Step 1: weekly block per module (`<module>/domain/week.ts`) and `src/modules/week` composing them: the current week runs Monday–today against the same days of the week before, a past week Monday–Sunday against the whole week before; a block without data is hidden (T74)
- [x] Step 2: `/semana` with a week switcher, neutral ↑/↓ and the value before; Hoy shows "Tu semana está lista" on Sundays and a quiet link the other days
- [x] Step 3: Ajustes → Avisos → "Tu semana: aviso del domingo" (20:00 by default), opens `/semana`; no Worker change
- [x] 343 tests
- [x] Owner check on the iPhone

## Brief updated (2026-12-13): gap against what is built
The owner updated the brief (`docs/prompt.md`). Phases 0–7 stay done; these features are new or differ from what was built. Order approved by the owner (T64): see the phase table at the top.

**Hábitos**
- [x] Habits that tick themselves (shared source mechanism + sources: training done, Chinese reviews finished, finance entry today, N meals with kcal) (phase 9); steps ≥ N (phase 11)
- [x] A habit reminder opens the app on that habit, ready to mark (phase 9)
- [x] "Límite" habits, e.g. screen time typed by hand, ✕ when over (phase 9)

**Entreno**
- [x] Meals: kcal and protein (optional), "Mis comidas" (saved meals, one tap, sorted by use), optional daily kcal/protein goal, Hoy shows done/left, days without kcal don't count as 0 (phase 8)
- [x] Maintenance estimate (MacroFactor style): weight trend EMA α≈0.1, TDEE over 21 days, needs 14 days with kcal + 2 weigh-ins/week, goal lose/keep/gain with pace, history chart; tests on synthetic series

**Chino**
- [x] Note field "origen"
- [x] Stroke-order writing (animation, traced, free with correction), optional "write the hanzi" card; Hanzi Writer after a licence check; stroke data cached in Dexie per character

**Salud (new module)**
- [x] iOS Shortcut writes `iCloud Drive/Atajos/salud.txt` (`fecha|pasos|sueño|fc reposo|kcal activas`); import in Entreno → Salud; charts; sleep before each workout; sleep ↔ performance view; in-app instructions (phase 11; owner uses steps only)

**Tu semana (new)**
- [x] Weekly screen (Sundays on Hoy + past weeks): training done vs planned, sets per muscle, records, habits %, kcal/protein, weight trend, TDEE, sleep, steps, spending/saving, Chinese reviews and streak; ↑/↓ vs last week; Sunday 20:00 push (time configurable)

**Inversiones (differs from T54–T57)**
- [x] Import `portfolio.json` too; Finanzas link becomes "Trading (bróker)" = cash + positions of the last real portfolio at the typed rate (today: money in + closed P&L)
- [x] R = result ÷ planned max loss from broker.json (today: from plan.json risk per share)
- [x] Rejected/failed orders kept as events (Excel EVENTOS)
- [x] Manual trades
- [x] EUR/USD rate typed at import, editable per trade; show USD and EUR; times shown in Madrid
- [x] Stats by period (week, month, all), max drawdown
- [x] Discipline: % with stop, days over the daily loss limit, trades outside the time window; limits configurable
- [x] Per-trade note and setup tag (phase 10)

**Tiempo de uso (owner request, 2026-12-13, not in the brief)**
- [x] (phase 9) Daily screen time from the iPhone into Hábitos: a "límite" habit (at most N, e.g. 2 h) that counts as met when under and as missed when over. No Shortcuts action on the owner's iPhone: typed by hand each night (T64). Missed is shown with a ✕ in ink, not red (red is only for money).

**Avisos**
- [ ] `docs/push.md`: step-by-step Worker deploy for a first-timer (today a short section in architecture.md)
