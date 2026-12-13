# Decisions

Each decision records what and why. Never delete one; supersede it with a new entry.

## Fixed by the owner (from the initial spec)

- **D1 PWA on GitHub Pages.** Installed from Safari, deployed by GitHub Actions. *Why:* no App Store, no server cost, same proven setup as finance-tracker.
- **D2 Data only on the phone.** IndexedDB via Dexie, no accounts, no cloud. *Why:* privacy and zero maintenance. Only exception: the push Worker (D12).
- **D3 Integer cents, local ISO days.** *Why:* no float errors; `YYYY-MM-DD` avoids timezone and DST bugs.
- **D4 Derived values are never stored.** Totals, streaks, balances, records are computed. *Why:* editing old data can never leave stale numbers.
- **D5 One database `life-app`, append-only versions.** *Why:* IndexedDB upgrades only run forward; editing an old version corrupts installed copies.
- **D6 One global JSON backup, additive restore.** *Why:* the phone is the only copy of the data; restore must never destroy anything.
- **D7 Two-tap deletes.** *Why:* no accidental loss.
- **D8 Spanish UI, English code.**
- **D9 Layers UI → hooks → pure domain / data.** *Why:* domain is testable without a browser.
- **D10 Finance migrated from finance-tracker** without behaviour changes; old app stays online until the owner confirms.
- **D11 Investments module never talks to a broker.** It only imports day-trader-skill files and shows results. Paper and real are always separate.
- **D12 Push via a Cloudflare Worker** (free plan, VAPID, cron every minute). It stores only `{id, text, schedule}` per reminder plus the subscription and a random token.

## Technical decisions taken during development

(Appended as they are taken.)
- **T1 Generic backup by table registry** (Phase 0). Each module declares its tables (`TableSpec`: name, primary key, validator) and Excel sheets in `src/data/modules.ts`. The file is `{app, schemaVersion, exportedAt, tables: {<table>: rows}}`. Restore validates every row first, then adds only rows whose primary key is missing, in one transaction. *Why:* one backup for all modules without each module re-implementing merge logic; adding a module cannot break the others. Blob fields (photos, Phase 3) will add optional encode/decode hooks to `TableSpec`.
- **T2 A table missing from a backup reads as empty.** *Why:* older backups predate newer modules; they must still restore.
- **T3 Last backup date lives in the `meta` table**, which is device-local and not backed up. *Why:* everything in one database; it says when *this* device was backed up.
- **T4 Excel always has an INFO sheet.** *Why:* SheetJS cannot write an empty workbook, and it records when the export was made.
- **T5 Module accents:** Hábitos amber `#e0a13a`, Entreno blue `#4a7fd6`, Finanzas mint, Chino terracotta `#b0663c`, Inversiones violet `#8a6cc4`. Used only on icons and charts. The active tab is marked with ink and a mint bar, because green is reserved for money.
- **T6 Icons are rasterized by `scripts/make-icons.mjs`** (Node only, no dependencies) from the same geometry as `public/icon.svg`. *Why:* no image tooling on the dev machine and no extra dependency for six PNGs.
- **T7 Tests are type-checked** (`tsconfig.app.json` includes `tests`) and `strict` is on explicitly.
- **T8 `.gitattributes` forces LF.** *Why:* development happens on Windows; CI and diffs stay clean.
- **T9 Finance tables are prefixed** (`financeAccounts`, `financeTransactions`, `financeSubscriptions`, `financeInvestments`, `financeMerchantRules`), Dexie v2, same indexes as finance-tracker v2. *Why:* Entreno and Inversiones will also have "transactions"-like and "accounts"-like data.
- **T10 Module-local repositories** live in `src/modules/<module>/data/`; `src/data` holds only the shared database, the backup machinery and the module registry. *Why:* each module stays self-contained, as it was in finance-tracker.
- **T11 No default account at startup** (finance-tracker created "Cuenta corriente" on launch). Finanzas with no accounts shows "Importar copia de Mis Finanzas" or "Empezar desde cero"; forms redirect there. *Why:* importing the old backup must not leave an extra empty account behind.
- **T12 Old Mis Finanzas backups** are read by the original validator (`legacyBackup.ts`, schemaVersion 1 and 2) and merged with the original additive logic (merchant rules added silently, local choices kept). The same row validators check the finance tables in the life-app backup. Backup schemaVersion is now 2.
- **T13 Backup nudge moved to Hoy only**; the finance summary no longer shows its own. The Excel sheets for Finanzas are unchanged (MOVIMIENTOS, CUENTAS, SUSCRIPCIONES, INVERSIONES).
- **T14 Persistent storage** is requested again after a successful backup; the footer explains that iOS often declines it and the backup is the protection.
- **T15 Streaks are always in days** (owner's choice). Daily/weekday habits: consecutive planned days done; days off and a pending today never break it. "X per week": days done across consecutive weeks that met the quota; only a finished week below the quota breaks it; the current week and the partial first week never do.
- **T16 Habits are ordered by expected time** (owner's choice): the habit's own "hora prevista", else its earliest reminder, else last under "Cuando quieras"; ties by creation. No manual reordering.
- **T17 Hoy lists every habit due today**, done and pending (owner's choice). "X per week" habits are due while the weekly quota is not met, and stay listed on the day they were done.
- **T18 One row per habit and day** (`habitLogs`, id `habitId|day`) with the day's total; 0 deletes the row. Undo = tap the check again / "−" one step. Past days are edited by selecting them in the detail calendar.
- **T19 Completion % over the last 30 days**: done / planned days; "X per week": done / (times × days ÷ 7), capped at 100 %. A pending today is left out so it never lowers the figure.
- **T20 Tests run with `TZ=Europe/Madrid`** (vitest `env`), with DST cases for 29 Mar and 25 Oct 2026.
- **T21 Training units are integers** (grams, metres, seconds), like money in cents; the UI shows kg and km with decimal commas. *Why:* exact sums for volume, no float drift.
- **T22 The exercise library is code, not data.** ~100 exercises in `catalog.ts` with stable `lib-…` ids; only own exercises are stored (and backed up). An own exercise that is in use is archived instead of deleted. *Why:* the library can grow with app updates without migrations.
- **T23 Sets are 'normal' or 'drop'** (owner's choice). Both count for volume and records.
- **T24 Routines have weekdays** (owner's choice); Hoy proposes the routines planned for today, else shows the last workout.
- **T25 The live workout is a `workouts` row with status 'active'**, saved on every change. Finishing keeps only done sets; with nothing done it is discarded. "Last time" and records ignore the draft. If a restore brings a second draft, the newest one is shown.
- **T26 Records** compare a workout with every earlier finished workout: heaviest weight, best Epley 1RM (`w × (1 + reps/30)`, 1 rep = w) and more reps at a weight already lifted; reps / time / distance for the other log types. An exercise done for the first time sets no records.
- **T27 Body weight: one entry per day** (`day` is the key; a second entry the same day replaces it). The 7-day average uses the entries in the 7 calendar days ending on each entry.
- **T28 No vibration on iPhone:** Safari does not support `navigator.vibrate`. The rest timer ends with an on-screen alert and a short beep (Web Audio; silent if the phone is muted). With the app closed or the screen locked it cannot alert; the timer is computed from timestamps and is right when the app is opened again.
- **T29 Live workout editing** keeps the draft in component state and saves it to Dexie after every change (never reads it back while editing), so fast typing cannot lose keystrokes. Tapping ✓ on an incomplete set fills the empty fields from last time's set; without last time it asks for the values. Unmarked sets are dropped on finish (the finish screen says how many).
- **T30 Rest timer** lives in `meta` (`training.rest`: end time, length, exercise), device-local and not backed up, so it survives closing the app. The beep is scheduled with Web Audio in the same tap that marks the set (iOS needs a tap to start audio) and rescheduled when the app comes back to the foreground. The audio session is 'ambient' where Safari supports it, so it mixes with music. Beep on/off is remembered (`training.beep`).
- **T31 Charts are hand-made SVG** (`src/shared/charts`), no chart library: one y axis, legend for 2+ series, last value labelled at the line end, tap/drag for a crosshair with the values, and a "Ver datos" table. Mark colours `#4a7fd6` (Entreno accent) and `#d08a1e`, checked with the dataviz palette validator (CVD-safe, contrast on white); text keeps the ink colours. Exercise chart: estimated 1RM and heaviest weight per session (same unit, one axis). Body weight: daily dots and the 7-day average line.
- **T32 Photos in the backup:** a table can declare `toBackup` / `fromBackup` (TableSpec). Photos travel as `data:image/jpeg;base64,…` and come back as Blobs; validators check the backup form. Export can leave photos out (`{ photos: false }`): photo rows are skipped and meal photos emptied. The Excel export never includes photos. Backup schemaVersion 5 (Dexie v5: `progressPhotos`, `meals`).
- **T33 Photo processing:** `createImageBitmap` with EXIF orientation (fallback `<img>`), canvas to 1080 px long side, JPEG 0.8. iOS turns HEIC into JPEG when picked through a file input. The file input (no `capture`) lets the user choose camera or library.
- **T34 Backup with photos takes two taps:** "Preparar copia con fotos" encodes them (can take seconds), then "Guardar copia con fotos (X MB)" opens the share sheet with a fresh tap, which iOS requires. "Guardar copia sin fotos" stays one tap. The expected size is shown before.
- **T35 Hoy → Entreno card:** the workout in progress (Continuar) if any; else the routines planned for today with Empezar; plus the last workout. Hidden when there is nothing to show.
- **T36 Spaced repetition with FSRS** (ts-fsrs 6, its synchronous `fsrs()` API with FSRS-6 default weights): retention 0.9 (owner's choice: default), learning steps 1 min / 10 min, relearning 10 min, maximum interval 100 years, fuzz on (deterministic per card in ts-fsrs). The scheduling state lives on each card; answers are logged in `zhReviews`. *Why:* the same algorithm as modern Anki, so imported progress carries over.
- **T37 A note has two cards**, hanzi → significado (recognition) and significado → hanzi (production). Both are always stored; the deck chooses which directions are studied (new decks: both; imported Anki decks: recognition only). Disabled directions are left out of the queue and every count.
- **T38 Daily queue:** per deck, up to `newPerDay` new cards (default 20) and `reviewsPerDay` review cards (default 200), minus what was answered today in that deck. Review cards are due by local day, learning cards by time. Order: learning due now, reviews (most overdue first), new (deck order), then learning due within 20 min. New siblings wait: a new card is not shown on a day its note was already studied or has its other card in the queue. The queue is derived from the cards and today's logs, never stored.
- **T39 Review history is kept** when a note or deck is deleted, so streak and stats stay complete. Undo restores the card and deletes the log entry.
- **T40 Stats:** "madura" = review card with an interval of 21+ days (Anki's rule); "aprendiendo" = learning, relearning and younger review cards. The streak counts days with at least one answer, ending today or yesterday. The forecast counts started cards due on each of the next 7 days (overdue ones today).
- **T41 Tone colours** (owner's choice, option a, no green/red): 1 blue, 2 orange, 3 violet, 4 dark brown, neutral grey. Tones come from the stored pinyin (tone marks or digits); the n-th hanzi takes the n-th syllable's tone, and if the counts differ the hanzi stay neutral. Backup schemaVersion 6; Excel sheets MAZOS, NOTAS, TARJETAS, REPASOS.
- **T42 Pinyin suggestion with pinyin-pro**, loaded on first use (separate ~290 kB chunk, precached for offline). It fills the pinyin while the hanzi are typed, until the user edits the pinyin. It can be wrong for polyphonic characters or neutral tones (谢谢 → "xiè xiè"), so the field stays editable. Duplicates (same hanzi ignoring spaces, same deck) are only warned about, never blocked. Search folds tone marks and accents, so "nihao" finds 你好.
