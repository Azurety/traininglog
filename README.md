# Training Log

A small installable web app (PWA) for my weekly training plan: daily check-offs and streak, lift logging with a rest timer, and body stats with a trend chart. Everything is stored on the phone, in the browser. No accounts, no server.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout |
| `styles.css` | Look and feel (light and dark mode) |
| `app.js` | All app logic and storage |
| `plan.js` | **The training plan.** Edit this to change exercises, sets and reps |
| `sw.js` | Offline support. Bump `VERSION` after any change |
| `manifest.webmanifest`, `icons/` | Makes it installable on Android |
| `starter-data.json` | Data logged so far. Import it once via More → Import backup |

## Put it on GitHub Pages

1. On GitHub, create a new repository, for example `training-log`. It can be public or private (private Pages needs a paid plan).
2. Click **Add file → Upload files**, drag in everything from this folder (keep the `icons` folder), and commit.
3. Go to **Settings → Pages**. Under *Build and deployment*, set Source to **Deploy from a branch**, branch **main**, folder **/ (root)**, and save.
4. After a minute, your app is at `https://<your-username>.github.io/training-log/`.

## Install on Android

Open that link in Chrome, tap **⋮ → Add to Home screen** (or **Install app**). Then open **More → Import backup** and choose `starter-data.json` to bring in what's been logged so far.

## Making changes

- Edit a file on GitHub (pencil icon) or locally, then commit.
- **Bump `VERSION` in `sw.js`** (v1 → v2) on every change, or the phone may keep showing the old version.
- To test locally: run `python3 -m http.server` in this folder and open `http://localhost:8000`.

## Your data

Data lives in the phone browser's storage under the key `trainingLog.v1`. Use **More → Export backup** regularly, and always before clearing Chrome data or switching phones. Uninstalling the app or clearing site data deletes it.
