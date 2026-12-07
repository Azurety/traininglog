# Training Log

A private, installable web app (PWA) for a weekly training plan: daily check-offs and
streak, a guided workout mode, smart next-session suggestions, training blocks with
automatic deload weeks, progress charts, body stats and a Sunday review. Everything is
stored on the phone, in the browser. No accounts, no server, works offline.

Live at **https://azurety.github.io/traininglog/**

## What's inside

- **Today** — habits (walk, jump rope), the session check-off, an optional readiness
  check-in, and today's plan with the suggested weight for each exercise. Swap an
  exercise for a variation (busy machine, sore joint), add an extra one, or tap
  **Start workout**.
- **Workout mode** — full-screen, one card per exercise: suggested weight and reps,
  warm-up sets, plates per side, a ✓ per set that starts the rest timer, notes. The
  workout is saved as a draft as you go, so closing the app doesn't lose it.
- **Lifts** — log or edit any session, see the suggestion and last time, progress
  charts (e1RM, top set, volume, reps), rep records and history with PRs.
- **Body** — weight, waist, body fat, muscle, visceral fat; 7-day average, weekly rate
  of change and a goal-weight estimate.
- **Review** — the week at a glance: completion, sessions, cardio, lifting volume per
  muscle (done vs planned), PRs, block week, deload advice and weekly notes.
- **Plan** — edit the weekly plan in the app: days, exercises, sets, reps, rest,
  alternates and variations that rotate each block; load a ready-made template; see
  planned weekly sets per muscle; browse 120 exercises with form guides; edit habits.
- **More** — block and deload settings, rest timer, logging options (RIR, partial
  reps, warm-ups), barbell and plates, goal weight, backup and restore.

## How the plan adapts

- **Training blocks.** Training runs in blocks (default 5 weeks: 4 training weeks and
  1 deload). The app always shows where you are: "Week 2 of 5 · Build · RIR 2".
- **Effort rises through the block.** Each training week has an effort target in
  *reps in reserve* (RIR: how many more reps you could have done). By default it goes
  RIR 3 → 2 → 2 → 1, so the block starts comfortable and finishes hard.
- **Deload week.** The last week of each block keeps the habit but drops the fatigue:
  by default half the sets at 90% of your working weights, stopping 4 reps short.
  Home days, walks and rope are unchanged. You can deload early, push a deload back a
  week or restart the block from the Plan tab; the app also suggests an early deload
  when lifts stall or check-ins are poor.
- **Double progression.** Each exercise has a rep range (e.g. 6–8). When every
  prescribed set reaches the top of the range, the next suggestion adds weight and
  starts again at the bottom. Missing the bottom of the range two sessions in a row
  suggests dropping about 10%. Bodyweight exercises progress to a harder variation.
- **Partial reps** are logged separately ("8 + 3p") and never count toward reps,
  volume, estimated 1RM or PRs, so progress numbers stay honest.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page shell |
| `css/` | `base.css` (design tokens and shared components) plus one file per tab |
| `data/plan.js` | **The default weekly plan.** Edit it here or in the app's Plan tab |
| `data/templates.js` | Ready-made programs you can load from the Plan tab |
| `data/exercises/*.js` | **The exercise library**: muscles, variations and form guides |
| `js/core/` | Logic with no UI: storage, plan, progression, stats (unit tested) |
| `js/ui/` | One module per tab, plus shared dialogs, picker, timer and chart |
| `js/app.js` | Starts the app and switches tabs |
| `sw.js` | Offline support. Bump `VERSION` after any change |
| `docs/ARCHITECTURE.md` | Data model and module contracts, for adding features |
| `tests/` | Unit tests (`npm test`) and a browser smoke test (`npm run e2e`) |
| `starter-data.json` | Data logged before the app existed. Import once via More → Import backup |

## Making changes

- **Change the plan:** use the Plan tab. Edits are saved on the phone and take
  priority over `data/plan.js` until you tap *Reset to default*.
- **Add an exercise:** create it in the app (Plan → Browse exercises → Create), or add
  an entry to a file in `data/exercises/` (copy a similar one; ids must be unique and
  variations must name existing ids). `npm test` checks the library.
- **Add a tab:** write a view module in `js/ui/` (see `docs/ARCHITECTURE.md`), add it to
  `VIEWS` in `js/app.js` and a `<section>` in `index.html`.
- **Bump `VERSION` in `sw.js`** on every change, or phones may keep the old version.
- **Test locally:** `npm run serve` (or `python3 -m http.server`) and open
  http://localhost:8000. `npm test` runs the unit tests; `npm run e2e` runs the browser
  test (needs Playwright).

## Your data

Data lives in the browser's storage under the key `trainingLog.v1` (an in-progress
workout under `trainingLog.draft`). The first time version 3 opens, it upgrades your
data in place and keeps an untouched copy of the old data under
`trainingLog.v1.pre-v2`. Importing a backup into a phone that already has data only adds
what's missing and never overwrites your entries, plan or settings; into an empty phone it
restores everything. Use **More → Export backup** regularly, and always before
clearing Chrome data or switching phones. Uninstalling the app or clearing site data
deletes everything.

General guidance, not personal coaching. Stop if something hurts.
