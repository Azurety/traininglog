# Architecture

Training Log is a static, offline-first PWA. No build step, no dependencies: plain
ES modules served as files (GitHub Pages, or `python3 -m http.server` locally).
All data lives in the browser's `localStorage`.

```
index.html              page shell: header, hero, tab bar, one empty <section> per view
css/base.css            design tokens, buttons, fields, cards, lists, dialogs, toast
css/<view>.css          styles owned by one view
data/plan.js            DEFAULT_PROGRAM — the default weekly plan (user-editable)
data/templates.js       other ready-made programs the user can load
data/exercises/*.js     the exercise library (lower, push, pull, other)
js/core/util.js         pure helpers (dates, formatting, escaping)
js/core/library.js      exercise lookup, search, variations
js/core/store.js        state, persistence, migration, import/export, change events
js/core/program.js      plan resolution, habits, day status, streak, training block / deload
js/core/progression.js  e1RM, set stats, PRs, next-session suggestions, warm-ups, plates
js/core/stats.js        weekly summaries, muscle volume, body trends, deload signals
js/ui/dom.js            DOM helpers, toast, dialogs
js/ui/guide.js          form guide dialog
js/ui/picker.js         exercise picker dialog (search, filters, variations)
js/ui/timer.js          global rest timer
js/ui/chart.js          SVG line chart (lineChart, autoChart)
js/ui/hero.js           the streak / week / training-block card above the tabs
js/ui/<view>.js         one module per tab (today, lifts, body, review, plan, settings)
js/ui/session.js        full-screen workout mode
js/app.js               bootstrap: load state, mount views, routing, service worker
sw.js                   offline cache (bump VERSION on every release)
tests/*.test.js         node:test unit tests for js/core (run `npm test`)
tests/e2e.mjs           Playwright browser test: every tab, a workout, a deload week, import, offline (`npm run e2e`)
```

Rules: `js/core/*` never touches the DOM (it runs in Node tests). Views only talk
to each other through `ctx.go()` and the store. Every module is an ES module.

## Data model (`localStorage["trainingLog.v1"]`)

The key name is historical; do not change it. `version` tracks the schema. Other keys:
`trainingLog.draft` (the workout in progress), `trainingLog.v1.pre-v2` (an untouched copy of
the data from before the v2 upgrade) and `trainingLog.v1.unreadable` (a copy of stored text
that failed to parse, kept before anything can overwrite it). When another tab saves, the
`storage` event makes this tab `store.reload()` so it never writes over newer data.

Importing a backup (`mergeBackup`): into an empty phone it restores everything, plan and
settings included. Otherwise it only adds what is missing (new days, lifts by id, body
entries and notes for new dates); what is already on the phone wins.

```js
state = {
  version: 2,
  days: {                        // one entry per date that has any check-in
    "2026-12-07": {
      date: "2026-12-07",
      walk: true, walkCount: 25,         // habit id → boolean, habit id + "Count" → number
      rope: true, ropeCount: 508,
      session: true,                     // the day's planned session done
      sessionMin: 50,                    // minutes, for cardio days
      readiness: { sleep: 2, energy: 3, soreness: 2 },   // optional, 1 = poor … 3 = good
      swaps: { "Back squat": "Goblet squat" },          // one-off swaps for this date
      added: [ Slot ],                                    // extra exercises for this date
      note: "text"
    }
  },
  lifts: [                       // one entry per exercise per session
    {
      id: "lx3k9a…", ex: "Back squat", date: "2026-12-08", ts: 1765200000000,
      sets: [
        { kg: 60, r: 8 },                          // minimum
        { kg: 60, r: 8, rir: 2 },                  // reps in reserve (0–5), optional
        { kg: 60, r: 7, partials: 3 },             // partial reps, never counted in r
        { kg: 20, r: 10, warmup: true },           // warm-up sets are excluded from stats
        { kg: 0, r: 0, sec: 30 }                   // time-based set (planks, carries, intervals, cardio)
      ],
      note: "felt strong", swappedFrom: "Leg press", deload: false
    }
  ],
  body: [ { date, kg, waist, fat, muscle, visceral } ],   // numbers or null
  notes: { "2026-12-07": "weekly note keyed by the week's Monday" },
  program: null,                 // null = use DEFAULT_PROGRAM; otherwise a full Program edited in-app
  custom: [ Exercise ],          // user-created exercises
  settings: Settings
}
```

### Settings

```js
settings = {
  cycle: {
    enabled: true,
    starts: ["2026-12-07"],      // Mondays where a block started (sorted). Latest start <= a week applies to it.
    length: 5,                   // weeks per block including the deload week (3–8)
    style: "both",               // deload style: "volume" | "intensity" | "both"
    setsPct: 50,                 // deload keeps this % of working sets (rounded, at least 1)
    loadPct: 90,                 // deload uses this % of the normal working weight (style intensity/both)
    deloadRir: 4,                // effort target in the deload week
    rir: null,                   // custom RIR per training week e.g. [3, 2, 1]; null = auto
    overrides: { "2026-12-28": "deload" }   // per week Monday: "deload" or "train"
  },
  barKg: 20,
  plates: [25, 20, 15, 10, 5, 2.5, 1.25],
  rest: { default: 90, auto: true, sound: true, vibrate: true },
  goalKg: null,
  showRir: true,                 // show the RIR picker on sets
  showPartials: false,           // show the partial-reps field on sets
  warmups: true                  // suggest warm-up sets for barbell lifts
}
```

### Program and slots

```js
Program = {
  name: "3 gym days + home",
  habits: [ { id: "walk", label: "Lunch walk", detail?: "", target: 20, unit: "min", days: [1,2,3,4,5], guide?: "Jump rope" } ],
  days: [ Day × 7 ],             // index 0 = Sunday
  extras: ["Goblet squat"]       // pinned at the top of the exercise picker
}
Day = { name, type: "gym" | "home" | "cardio" | "rest", note?, warmup?, target?: minutes (cardio), exercises: [ Slot ] }
Slot = {
  ex: "Back squat", sets: 4,
  reps?: 8 | [6, 8],             // reps (range = double progression)
  sec?: 30 | [20, 30],           // time per set instead of reps
  perSide?: true, rest?: 150, note?: "slow",
  alts?: ["Goblet squat"],       // preferred swaps
  rotate?: ["Back squat", "Front squat"],   // variation per block: rotate[(block - 1) % n]
  cycle?: boolean                // follow the block (default: day.type === "gym")
}
```

Legacy string reps ("6–8", "12–15, slow", "10 each side", "20–30 s each side") must be
accepted by `parseSlot()` in program.js so an old-style plan still works.

### Exercise (data/exercises/*.js)

```js
{
  id: "back-squat", name: "Back squat", aliases?: [],
  pattern: "Squat",              // one of library PATTERNS
  equipment: "barbell",          // one of library EQUIPMENT keys
  kind: "weight",                // weight | bodyweight | band | time | cardio
  muscles: { primary: ["quads", "glutes"], secondary: ["hamstrings", "lowerback", "core"] },
  increment?: 5,                 // kg step; default from equipment (library.defaultIncrement)
  unilateral?: true,             // reps are per side
  assisted?: true,               // kg logged is assistance: progress means less
  level: "beginner" | "intermediate" | "advanced",
  easier?: "goblet-squat", harder?: "front-squat",   // progression chain (ids)
  variations: ["front-squat", "goblet-squat", "leg-press"],   // swap options (ids)
  setup: "…", cues: ["…", "…", "…"], mistakes: ["…", "…", "…"]
}
```

Muscles: chest, back, shoulders, biceps, triceps, quads, hamstrings, glutes, calves, core, lowerback.
Weekly muscle volume counts a working set as 1 for each primary muscle and 0.5 for each secondary.

## Training blocks, effort and deloads

A block is `length` weeks; the last week is the deload. Training weeks ramp effort
by reps in reserve (RIR): auto targets go from 3 down to 1 across the training weeks
(`round(3 - 2 * i / (n - 1))`; one training week = RIR 2). Labels: RIR ≥ 3 "Base",
2 "Build", ≤ 1 "Push", deload "Deload".

Deload week, for slots that follow the block:
- `volume`: sets × setsPct% (at least 1), same load, RIR = deloadRir
- `intensity`: same sets, load × loadPct% (rounded down to the increment), RIR = deloadRir
- `both`: both cuts (default)
Home-day slots, habits and walks are not changed. Time-based gym slots (intervals) get
half the sets.

Actions (pure functions in program.js returning a new cycle object):
`deloadNow(cycle, today)` — this week becomes a deload; the next block starts next Monday.
`postponeDeload(cycle, today)` — this week trains, next week deloads, next block after that.
`startBlock(cycle, today)` — a new block starts this Monday.

## Progression (double progression)

For a slot with reps [lo, hi], using the most recent earlier session of that exercise
(working sets only, partials and warm-ups ignored):
- no history → "new": no weight yet; "pick a weight you could lift about hi + RIR times"; target reps = hi
- the prescribed number of sets at the top weight all ≥ hi → "increase": top weight + increment,
  target reps lo (twice the increment when logged RIR shows every set was 2+ reps easier than the target;
  exercises with `assisted: true` remove assistance instead)
- any set < lo in each of the last two sessions → "reduce": −10%, rounded to increment
- otherwise → "repeat": same weight, beat last reps
- bodyweight/band at the top of the range → "harder": suggest the `harder` variation (or add reps)
- time slots: +5 s once every set hits the top of the time range
- deload week → "deload": apply the deload rules to the last working weight

## UI contract

`index.html` has one `<section class="pane" id="p-<id>">` per view. A view module:

```js
export default {
  id: "today", title: "Today",
  mount(el, ctx) {},         // once: build DOM, bind events (delegate on el)
  render(ctx) {},            // when shown and after every store change while visible
  show(ctx, params) {}       // optional: navigated to with params, e.g. { ex, date }
}
```

`ctx = { store, go(viewId, params), today() }`. Views may also export `dayChanged(ctx)`, called
when the date rolls over while the app is open. Workout mode (`session.js`) is a full-screen dialog
opened from Today; it keeps its in-progress state in `store.draft` and tells Today about changes
with a `session-change` event on `document`. When a draft is resumed it is reconciled with
`slotsFor()`: swaps, additions and plan edits made since are applied to cards with no work on
them; cards with ticked or typed sets or a note are kept as they are. Shared UI helpers live in `js/ui/dom.js`,
`guide.js`, `picker.js` and `timer.js` (see JSDoc there). Views style themselves in
`css/<view>.css` using the tokens from `css/base.css`.
