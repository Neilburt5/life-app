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
