// Browser test: serves the app, opens it in Chromium, clicks through every tab in
// light and dark mode and runs the main flows across views (workout, deload, import,
// offline, swaps and resuming a workout). Fails on any console error.
// Run: npm run e2e            (PORT=8123 SHOTS=1 npm run e2e to save screenshots)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// Playwright is installed globally (not a project dependency), so load it with require.
const { chromium } = createRequire(import.meta.url)("playwright");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT || 8123);
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS === "1" ? "/tmp/traininglog-shots" : process.env.SHOTS) : null;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };

/** Minimal static file server for the app folder. */
export function serve(port = PORT) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(root, url === "/" ? "index.html" : url);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

const SEED = {
  days: { "2026-12-03": { date: "2026-12-03", rope: true, ropeCount: 508 }, "2026-12-06": { date: "2026-12-06", rope: true, ropeCount: 1001 } },
  lifts: [
    { id: "a1", ex: "Back squat", date: "2026-11-24", ts: 1, sets: [{ kg: 60, r: 8 }, { kg: 60, r: 8 }, { kg: 60, r: 7 }, { kg: 60, r: 7 }] },
    { id: "a2", ex: "Back squat", date: "2026-12-01", ts: 2, sets: [{ kg: 60, r: 8 }, { kg: 60, r: 8 }, { kg: 60, r: 8 }, { kg: 60, r: 8 }] },
    { id: "b1", ex: "Bench press", date: "2026-12-02", ts: 3, sets: [{ kg: 50, r: 8 }, { kg: 50, r: 7 }, { kg: 50, r: 6 }, { kg: 50, r: 6 }] },
    { id: "c1", ex: "Push-ups", date: "2026-12-01", ts: 4, sets: [{ kg: 0, r: 12 }, { kg: 0, r: 10 }] }
  ],
  body: [{ date: "2026-11-29", kg: 108.4 }, { date: "2026-12-06", kg: 107.5, fat: 32.1, muscle: 70.2, visceral: 21.5 }]
};

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

  /** A fresh browser context (own storage) at a fixed time, optionally seeded. */
  async function open(name, { now = "2026-12-08T09:00:00", seed = SEED, dark = false } = {}) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: dark ? "dark" : "light" });
    const page = await context.newPage();
    page.on("console", (m) => { if (m.type() === "error") errors.push(`[${name}] ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(`[${name}] ${String(e.stack || e)}`));
    await page.clock.setFixedTime(new Date(now));
    if (seed) await page.addInitScript((sd) => { if (!localStorage.getItem("trainingLog.v1")) localStorage.setItem("trainingLog.v1", JSON.stringify(sd)); }, seed);
    await page.goto(`http://localhost:${PORT}/index.html`);
    await page.waitForSelector("#tabs button");
    return { context, page };
  }
  const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("trainingLog.v1")));
  const check = (ok, msg) => { if (!ok) errors.push(msg); };

  // 1. Every tab renders (light and dark), and v1 data is migrated.
  for (const dark of [false, true]) {
    const { context, page } = await open(dark ? "tabs-dark" : "tabs", { dark });
    const tabs = await page.$$eval("#tabs button", (bs) => bs.map((b) => b.dataset.view));
    for (const t of tabs) {
      await page.click(`#tabs [data-view="${t}"]`);
      await page.waitForTimeout(150);
      check((await page.textContent(`#p-${t}`)).trim(), `tab ${t} is empty`);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${t}${dark ? "-dark" : ""}.png`, fullPage: true });
    }
    check((await stored(page)).version === 2, "stored data was not migrated to version 2");
    check(await page.evaluate(() => !!localStorage.getItem("trainingLog.v1.pre-v2")), "pre-v2 backup copy missing");
    await context.close();
  }

  // 2. A workout from Today: tick a set, finish; the lift, session and review all update.
  {
    const { context, page } = await open("workout");
    await page.click('#p-today [data-act="start"]');
    await page.waitForSelector("dialog.full[open]");
    await page.click('dialog.full [data-act="done"]:not([data-w])');
    check(await page.isVisible("#rest"), "rest timer did not start after ticking a set");
    await page.click('dialog.full [data-act="finish"]');
    await page.waitForFunction(() => !document.querySelector("dialog.full"));
    await page.keyboard.press("Escape");
    const s = await stored(page);
    check(s.lifts.some((l) => l.ex === "Back squat" && l.date === "2026-12-08"), "workout lift was not saved");
    check(s.days["2026-12-08"]?.session === true, "session check-off not set after the workout");
    check(!(await page.evaluate(() => localStorage.getItem("trainingLog.draft"))), "workout draft not cleared");
    await page.click('#tabs [data-view="review"]');
    check((await page.textContent("#p-review")).includes("Back squat"), "review does not list the new lift");
    await context.close();
  }

  // 3. A deload week (week 5 of the block): fewer sets, high RIR, deload shown in the header.
  {
    const seed = { ...SEED, settings: { cycle: { starts: ["2026-12-07"], length: 5 } } };
    const { context, page } = await open("deload", { now: "2027-01-05T09:00:00", seed });
    check(/deload/i.test(await page.textContent("#hero")), "hero does not show the deload week");
    const plan = await page.textContent("#p-today");
    check(plan.includes("2 × 6–8 @ RIR 4"), "deload prescription for Back squat not shown (expected 2 × 6–8 @ RIR 4)");
    await context.close();
  }

  // 4. Importing the starter data into an empty phone.
  {
    const { context, page } = await open("import", { seed: null });
    await page.click('#tabs [data-view="settings"]');
    await page.setInputFiles("#set-import", path.join(root, "starter-data.json"));
    await page.waitForTimeout(300);
    const s = await stored(page);
    check(s.body.some((b) => b.date === "2026-12-06" && b.fat === 32.1), "starter data body entry not imported");
    check(s.days["2026-12-06"]?.ropeCount === 1001, "starter data days not imported");
    await context.close();
  }

  // 5. Offline: once the service worker has cached the app, it loads without a network.
  {
    const { context, page } = await open("offline");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForSelector("#tabs button");
    await page.waitForTimeout(500);
    await context.setOffline(true);
    const before = errors.length;
    await page.reload();
    await page.waitForSelector("#tabs button", { timeout: 5000 }).catch(() => errors.push("app did not load offline"));
    check((await page.textContent("#p-today")).includes("Back squat"), "Today view empty when offline");
    // Failed network requests are expected offline; only keep real script errors.
    errors.splice(before, errors.length - before, ...errors.slice(before).filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e)));
    await context.close();
  }

  // 6. Swaps and additions: a note survives an in-workout swap, a resumed workout picks up
  //    swaps and additions made on Today, and a timed exercise is added with a time target.
  {
    const { context, page } = await open("swaps");
    const pick = async (name) => {
      await page.waitForSelector("dialog[open] input[type=search]");
      await page.fill("dialog[open] input[type=search]", name);
      await page.click(`dialog[open] [data-pick="${name}"]`);
    };
    await page.click('#p-today [data-act="start"]');
    await page.waitForSelector("dialog.full[open]");
    await page.fill("dialog.full #sx-note-0", "knee felt fine");
    await page.click('dialog.full [data-act="swap"][data-i="0"]');
    await pick("Goblet squat");
    await page.waitForTimeout(150);
    check((await page.textContent('dialog.full [data-card="0"]')).includes("Goblet squat"), "in-workout swap not applied");
    check(await page.inputValue("dialog.full #sx-note-0") === "knee felt fine", "note lost when swapping in the workout");
    await page.click("dialog.full [data-close]");
    await page.waitForFunction(() => !document.querySelector("dialog.full"));
    // Swap the second exercise and add a plank on Today, then resume.
    await page.click('#p-today [data-act="swap"][data-i="1"]');
    await pick("Dumbbell Romanian deadlift");
    await page.waitForTimeout(150);
    await page.click('#p-today [data-act="add"]');
    await pick("Plank");
    await page.waitForTimeout(150);
    check(/Plank[\s\S]*\d+–\d+ s/.test(await page.textContent("#p-today")), "added Plank has no time target on Today");
    await page.click('#p-today [data-act="start"]');
    await page.waitForSelector("dialog.full[open]");
    const cards = await page.$$eval("dialog.full [data-card] .sx-title b", (bs) => bs.map((b) => b.textContent));
    check(cards[0] === "Goblet squat", `resumed workout lost the in-workout swap (got ${cards[0]})`);
    check(cards[1] === "Dumbbell Romanian deadlift", `resumed workout ignored the swap made on Today (got ${cards[1]})`);
    check(cards.includes("Plank"), "resumed workout is missing the exercise added on Today");
    check(await page.inputValue("dialog.full #sx-note-0").catch(() => "") === "knee felt fine", "note lost after resuming");
    await context.close();
  }

  await browser.close();
  server.close();
  if (errors.length) { console.error("E2E FAILED:\n" + errors.join("\n")); process.exit(1); }
  console.log(`E2E OK: tabs (light + dark), workout, deload week, import, offline, swaps and resume${SHOTS ? `; screenshots in ${SHOTS}` : ""}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
