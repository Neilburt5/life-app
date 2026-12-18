# Architecture

```text
UI          src/modules/<module>/pages, components      src/shell (tab bar, Más, Ajustes, update prompt)
   ↓
Hooks       src/modules/<module>/hooks, src/data/hooks.ts (live Dexie queries via dexie-react-hooks)
   ↓
Domain      src/modules/<module>/domain, src/shared (pure TS, tested)
Data        src/modules/<module>/data (repositories), src/data (db.ts: the single Dexie DB; backupFormat.ts pure; backupStore.ts Dexie; modules.ts registry)
Services    src/services (backup file, Excel, share sheet, storage persistence)
```

## Modules

| Module | Folder | Phase |
|---|---|---|
| Hoy (home) | `src/modules/today` | 0 (empty), filled as modules arrive |
| Finanzas | `src/modules/finance` | 1 |
| Hábitos | `src/modules/habits` | 2 |
| Entreno (+ comidas, progreso) | `src/modules/training` | 3 |
| Chino | `src/modules/chinese` | 4 |
| Avisos push | `server/` + `src/modules/habits` | 5 |
| Inversiones | `src/modules/trading` | 6 |
| Salud (screens inside Entreno) | `src/modules/health` | 11 |
| Tu semana | `src/modules/week` (+ each module's `domain/week.ts`) | 12 |
| Widget (Hoy summary) | `sync-worker/` + `src/modules/widget` | 14 |

## Routes (HashRouter)
Phase 8 adds `/entreno/mis-comidas` (list, one tap), `/entreno/mis-comidas/nueva|:id` (editor) and `/entreno/nutricion` (Gasto y objetivo).

`/` Hoy · `/habitos` · `/entreno` · `/finanzas` · `/mas` → `/chino`, `/ajustes` → `/inversiones`.

Hábitos: `/habitos`, `/habitos/nuevo`, `/habitos/archivados`, `/habitos/:id` (detail + calendar), `/habitos/:id/editar`.

Chino (lazy-loaded): `/chino` (Estudiar), `/chino/estudiar[?mazo=]`, `/chino/mazos`, `/chino/estadisticas`, `/chino/importar`, `/chino/mazo/nuevo`, `/chino/mazo/:id` (notes), `/chino/mazo/:id/editar`, `/chino/nota/nueva[?mazo=]`, `/chino/nota/:id`.

Finanzas: `/finanzas` (Resumen), `/finanzas/movimientos`, `/finanzas/suscripciones`, `/finanzas/patrimonio`, forms under `/finanzas/{nuevo,movimiento/:id,suscripcion/…,cuenta/…,inversion/…}`, `/finanzas/apple-pay`.

Salud: `/entreno/salud` (a section of Entreno: summary, charts, sleep ↔ training, salud.txt import and shortcut steps).

Inversiones: `/inversiones` (Diario), `/inversiones/estadisticas`, `/inversiones/importar`, `/inversiones/nueva` (manual trade), `/inversiones/operacion/:id` (trade: note, setup, rate, max loss). Pages load lazily.

## Push Worker (`server/`, phase 5)

Cloudflare Worker `life-app-push` (https://life-app-push.life-app-push.workers.dev), deployed with `cd server && npx wrangler deploy`.
- `POST /devices` {subscription} → {id, token}; `PUT /devices/:id` (Bearer token) {timeZone, reminders, skips, subscription?}; `POST /devices/:id/test`; `DELETE /devices/:id`; `GET /health`.
- Cron `* * * * *`: for each device, reminders due at that local minute and not skipped are pushed.
- KV namespace `STATE`, key `devices`: {id: {tokenHash, subscription, timeZone, reminders, skips, createdAt, updatedAt}}.
- Secret `VAPID_PRIVATE_JWK` (never in the repo); vars `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT`, `ALLOWED_ORIGINS`.
- Shared protocol: `server/src/protocol.ts` (imported by the app). App side: `src/modules/reminders` (plan, client, `PushSync`, Ajustes section), `public/push-sw.js`.
- Device-local `meta`: `push.device`, `push.settings`, `push.lastSync`.

## Widget sync Worker (`sync-worker/`, phase 14)

Cloudflare Worker `life-app-sync` (https://life-app-sync.life-app-push.workers.dev), deployed with `cd sync-worker && npx wrangler deploy` (README).
- `PUT /s/<id>` (Bearer secret; first PUT sets it) stores the summary; `GET /s/<id>` public, `no-store`; `DELETE /s/<id>` (Bearer); other methods 405.
- KV namespace `SUMMARIES`, key `s:<id>`: {tokenHash, summary, writtenAt}. No secrets in the repo.
- Shared shape and check: `sync-worker/src/protocol.ts`. App side: `src/modules/widget` (`buildSummary`, client with pending queue, `WidgetSync` in the shell, Ajustes section).
- Device-local `localStorage['widget.sync']`: config (Worker URL, id, secret), lastOkAt, pending, lastSent, pendingDelete.

## Cross-module backup and Excel

Each module registers a `ModuleData` in `src/data/modules.ts`: its `TableSpec`s (table, primary key, validator) and its Excel sheets.

```json
{ "app": "life-app", "schemaVersion": 1, "exportedAt": "...", "tables": { "<table>": [ ... ] } }
```

- `parseBackup` validates every row; one bad row rejects the file. Missing tables read as empty.
- `importTables` adds only rows whose primary key is missing, all in one transaction.
- Excel: one sheet per record type (from each module) + `INFO`.

## Data model (Dexie `life-app`)

Each `version(n)` is listed here with what it added.

- **v1 (Phase 0):** `meta` (key → value; device-local settings such as `lastBackup`; not backed up).
- **v2 (Phase 1):** Finanzas, from finance-tracker v2.

```text
financeAccounts       id, name, kind (checking|savings|cash|other), openingBalance, archived, createdAt
financeTransactions   id, type (expense|income|transfer), amount (>0 cents), date, accountId, toAccountId,
                      category (null for transfers), note, subscriptionId, importKey (Apple Pay), createdAt, updatedAt
financeSubscriptions  id, name, amount, period (weekly|monthly|quarterly|yearly), nextCharge, billingDay,
                      category, accountId, active, createdAt, updatedAt
financeInvestments    id, name, kind, invested, value, valuedOn, note, createdAt, updatedAt
financeMerchantRules  merchant (normalized), category, updatedAt
```

Finance domain decisions carried over from finance-tracker: derived balances, transfers are neither income nor expense, fixed categories, subscriptions never create movements by themselves ("Cobrado" / "Saltar"), investments valued by hand, accounts with movements are archived instead of deleted, Apple Pay import via a Shortcuts text file with the whole line as dedupe key.
- **v3 (Phase 2):** Hábitos.

```text
habits     id, name, icon (emoji), color, kind (check|count), target, unit, step,
           frequency {daily | weekdays: [1..7] | perWeek: times}, time ('HH:MM' | null),
           reminders [{id, type: 'at', time} | {id, type: 'every', hours, from, to}],
           startDate, archived, createdAt, updatedAt
habitLogs  id ('habitId|YYYY-MM-DD'), habitId, day, value (day total), updatedAt     indexes: habitId, day
```
- **v4 (Phase 3):** Entreno. Integers only: weight in grams, distance in metres, time in seconds.
  The ~100 library exercises ship with the app (`training/domain/catalog.ts`, ids `lib-…`, stable forever);
  `exercises` holds only own exercises.

```text
exercises    id, name, muscle, equipment, logType (weightReps|reps|time|distanceTime), archived, createdAt, updatedAt
routines     id, name, days [1..7], position, createdAt, updatedAt,
             exercises [{id, exerciseId, restSec, sets [{kind (normal|drop), weightG, reps, seconds, meters}]}]
workouts     id, status (active|done), name, routineId, day, startedAt, endedAt, note, createdAt, updatedAt,
             exercises [{id, exerciseId, restSec, note, sets [{id, kind, weightG, reps, seconds, meters, done}]}]
                                                                         indexes: status, day, routineId
bodyWeights  day (key), grams, updatedAt
```
- **v5 (Phase 3):** photos as Blobs (backup: data URLs, see T32).

```text
progressPhotos  id, day, blob (JPEG ≤1080 px), width, height, note, createdAt, updatedAt     index: day
meals           id, day, time (HH:MM | null), type (breakfast|lunch|dinner|snack), text, photo (Blob | null), createdAt, updatedAt     index: day
```

Device-local in `meta`: `training.rest` (running rest timer), `training.beep` (beep on/off), `chinese.study` (hide pinyin, autoplay), `chinese.lastDeck` (deck for the next new note).

- **v6 (Phase 4):** Chino. FSRS scheduling with ts-fsrs (see T36–T48). Libraries: ts-fsrs (scheduler), pinyin-pro (pinyin suggestion, lazy), fflate + fzstd + sql.js (Anki import, lazy; sql.js wasm precached).

```text
zhDecks    id, name, newPerDay, reviewsPerDay, directions [recognition|production], position, createdAt, updatedAt
zhNotes    id, deckId, hanzi, pinyin, meaning, example, tags [], createdAt, updatedAt                index: deckId
zhCards    id (noteId|direction), noteId, deckId, direction, state (new|learning|review|relearning), due (ISO),
           stability, difficulty, scheduledDays, learningSteps, reps, lapses, lastReview (ISO | null), order
                                                                                          indexes: noteId, deckId
zhReviews  id, cardId, noteId, deckId, direction, day, reviewedAt, grade (1-4), stateBefore,
           due, scheduledDays, stability, difficulty                                     indexes: cardId, day
```

- **v7 (Phase 6):** Inversiones. Only imported data; trades, P&L, R and stats are derived (see T52–T57). No new library.

```text
tradeFills  id (account|at|symbol|side|qty|priceCents|n), account (paper|real), day (New York), at (NY ISO with offset),
            symbol, side (buy|sell), qty (shares, ≤6 decimals), priceCents (USD cents), importedAt
                                                                                          indexes: account, day
tradePlans  id (day|symbol|side|entryTime), day, symbol, side, setup, entryTime, entryCents, stopCents, targetCents,
            riskPerShareCents, targetR, odds ({replays, pTarget, pStop, pGreen, avgR} | null), importedAt   index: day
```

Device-local in `meta`: `trading.account` (account shown in Diario/Estadísticas), `trading.eurPerUsd` (last rate typed). The real account appears in Finanzas as the investment with id `trading-real`.

- **v8 (Phase 8):** Nutrición (module `src/modules/nutrition`, screens inside Entreno). Meals gain `kcal` and `proteinG` (whole numbers or null; the upgrade sets null on old rows, older backups read as null). Totals, weight trend and the maintenance estimate are derived (T65).

```text
meals              … + kcal (int | null), proteinG (int g | null)
savedMeals         id, name, type (MealType | null), text, kcal, proteinG, uses, lastUsedAt, createdAt, updatedAt
nutritionDays      day (key), complete (bool), updatedAt          only complete days count in the estimate
nutritionSettings  id ('goal'), kcal, proteinG (daily targets | null), weightGoal (lose|keep|gain | null),
                   paceG (g/week: lose 250/500/750, gain 250/500, keep 0), updatedAt
```
- **v9 (Phase 9):** habit sources and limits (T67, T68). No new table or index; the upgrade sets `source: null` on old habits, older backups read as null.

```text
habits     … + kind check|count|limit (limit: target = maximum, 0 allowed; unit 'min' = time, shown as h + min)
               + source null | {training, routineId|null} | {chinese} | {finance} | {meals, count 1..10}   (check habits only)
habitLogs  value 0 is kept as a row for a manual untick of a source day, and for a limit logged as 0
```
Days a source marks are derived (`habits/domain/sources.ts` → effective values), never stored; `habits/data/sourceFacts.ts` reads only the tables the linked habits need.
- **v10 (Phase 10):** Inversiones v2 (T69–T71). The upgrade sets `source: 'skill'`, `eurPerUsd: null` on old fills; older backups read the same.

```text
tradeFills       … + source (skill | manual), eurPerUsd (rate typed at import | null)
tradeDecisions   id, account, day, at, status (approved|declined|placed|denied|failed), symbol, side, qty,
                 maxLossCents, stopCents, text, importedAt                    indexes: account, day
tradeNotes       tradeId (key = opening fill id), note, setup, eurPerUsd, maxLossCents, updatedAt
tradePortfolios  account (key; only the last one), cashCents, positions [{symbol, shares, costCents}], eurPerUsd, importedAt
tradeSettings    id ('limits'), maxLossPerTradeCents, maxDailyLossCents, maxTradesPerDay, noEntriesBefore, noEntriesAfter (NY), updatedAt
```
R, setup, stop, periods, drawdown and discipline are derived (`trading/domain/trades.ts`, `discipline.ts`); New York ↔ Madrid by rule in `trading/domain/time.ts`.
- **v11 (Phase 11):** Salud (T72, T73).

```text
healthDays  day (key), steps, sleepMin, restingHr, activeKcal (each whole or null), importedAt
habits      … + source {steps, min 1..100000}
```
Sleep on day D = the night ending on the morning of D. salud.txt is read by `health/domain/healthFile.ts` (dates and line splitting shared with Apple Pay in `shared/shortcutFile.ts`); averages, series and the sleep ↔ training split are derived (`health/domain/summary.ts`, `sleepTraining.ts`).
