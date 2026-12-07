# Training Log

A small installable web app (PWA) for my weekly training plan: daily check-offs and streak, lift logging with a rest timer, progress charts, body stats, a weekly review, and built-in form cues. Everything is stored on the phone, in the browser. No accounts, no server.

Live at **https://azurety.github.io/traininglog/**

## What's inside

- **Today** — daily walk, jump rope and session check-offs, plus the plan for that day.
- **Lifts** — log sets with a date, see the previous session, use the rest timer, and follow a progress chart for each exercise (estimated 1RM, top set, volume or total reps).
- **Body** — weight, waist, body fat, muscle mass and visceral fat, with a trend chart.
- **Review** — a week-by-week summary for the Sunday review: completion, sessions, cardio, lifting volume, PRs, body-weight change, daily check-ins and a notes field.
- **Form guides** — tap **?** beside any plan exercise for short setup, cue and mistake reminders. General guidance, not personal coaching.
- **Offline** — install it from Chrome and it works without a connection.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout |
| `styles.css` | Look and feel (light and dark mode) |
| `app.js` | All app logic and storage |
| `plan.js` | **The training plan.** Edit this to change exercises, sets and reps |
| `guides.js` | **The form guides.** Keyed by the exact exercise names in `plan.js` |
| `sw.js` | Offline support. Bump `VERSION` after any change |
| `manifest.webmanifest`, `icons/` | Makes it installable on Android |
| `starter-data.json` | Data logged so far. Import it once via More → Import backup |

## Making changes

- Edit a file on GitHub (pencil icon) or locally, then commit.
- **Bump `VERSION` in `sw.js`** (v2 → v3) on every change, or the phone may keep showing the old version.
- When adding or renaming an exercise in `plan.js`, add a matching entry in `guides.js` (the app falls back to general cues if one is missing).
- To test locally: run `python3 -m http.server` in this folder and open `http://localhost:8000`.

## Your data

Data lives in the phone browser's storage under the key `trainingLog.v1`. Weekly review notes are saved in the same place and included in exports. Use **More → Export backup** regularly, and always before clearing Chrome data or switching phones. Uninstalling the app or clearing site data deletes it.
