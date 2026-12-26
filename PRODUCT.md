# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One person: the owner, a Spanish speaker who trains at home, studies Chinese (Duolingo, HSK books, Anki), saves and invests. He uses the app on his iPhone, one-handed, many short times a day: ticking habits, logging a set during a workout, adding a meal or an expense, reviewing flashcards. He builds the app with Claude Code and reviews changes on the phone.

## Product Purpose
"Home" (repo: life-app) puts his daily life in one installed app: habits, training with nutrition and progress, personal finance, Chinese study, iPhone Health data, a weekly summary and a trading journal. Success: he opens it every day instead of five separate apps, logging takes seconds, and the weekly summary tells him honestly how the week went.

## Positioning
Built for exactly one person and his routines: his training plan, his decks, his accounts, his Shortcuts automations. All data stays on his own devices (iPhone, and iPad kept in step by end-to-end encrypted sync). Modules talk to each other (a finished workout ticks the training habit, Apple Pay payments become expenses, trading results feed net worth), which separate apps cannot do.

## Operating Context
- Installed from Safari as a home-screen PWA on iPhone; works offline; updates arrive with an in-app "Nueva versión" prompt after a push to `main` (GitHub Pages).
- iOS Shortcuts automations write text files to iCloud Drive (Apple Pay payments, Health data) that the app imports.
- A Scriptable widget shows the Hoy summary; push reminders come from a small Cloudflare Worker.
- Trading happens in Claude Code with day-trader-skill; the app only imports its JSON files and never talks to a broker.
- Used in short bursts: at the supermarket till, between sets, before sleeping, on Sunday evening for "Tu semana".

## Capabilities and Constraints
- Modules: Hoy, Hábitos, Entreno (routines, live workout, history, progress, photos, meals with kcal/protein, maintenance estimate, Salud), Finanzas (movements, accounts, subscriptions, net worth, Apple Pay import), Chino (FSRS flashcards, Anki import, writing practice), Inversiones (trading journal), Guitarra (iPad only: chord library, rounds of chord changes, progress), Tu semana, Ajustes (backup, Excel, appearance, reminders, widget, sync).
- Data lives only on the phone (IndexedDB). Exceptions the owner approved: reminder text and schedule on the push Worker; the Hoy summary (totals only) on the widget Worker when activated.
- One JSON backup for everything; restore only adds. Deletes need two taps. No UI error may lose data.
- Out of scope: calendar, email, golf (own app).
- Terminology (UI is Spanish): Hoy, Hábitos, Entreno, Finanzas, Más, Chino, Inversiones, Ajustes, Tu semana, "Día completo", "Mis comidas".
- Full rules: `CLAUDE.md`; feature brief: `docs/prompt.md`; decisions: `docs/decisions.md`.

## Brand Commitments
- Name on the home screen: Home. Logo and icon in `design/`.
- Voice: plain Spanish, sentence case, short; buttons say what happens ("Guardar entreno"); empty screens invite action; errors say how to fix the problem.
- The visual system already exists and is fixed by the owner (logo palette in light and dark, Public Sans, double accounting underline on totals, one accent per module): see `CLAUDE.md` → Design and `DESIGN.md` when present.

## Evidence on Hand
Real screens in the deployed app (https://neilburt5.github.io/life-app/), the owner's training plan and decks. There are no testimonials, metrics or other users: never invent them.

## Product Principles
1. Logging must take seconds and work one-handed, offline.
2. The owner's data is his: on the phone, exportable, never lost by a UI error.
3. Honest numbers: derived values are computed, never stored or rounded to flatter; days without data are shown as missing, not as zero.
4. Modules connect so nothing is typed twice.
5. Calm daily tool, not a showcase: no decoration that slows down a daily action.

## Accessibility & Inclusion
Touch targets ≥ 44 px, inputs ≥ 16 px font, Reduce Motion respected, contrast checked in light and dark, Dynamic-Type-friendly layouts that wrap instead of truncating important numbers.
