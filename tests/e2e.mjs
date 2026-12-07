// Browser smoke test: serves the app, opens it in Chromium, clicks through every
// tab and the main flows, and fails on any console error.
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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e.stack || e)));
  await page.clock.setFixedTime(new Date(process.env.NOW || "2026-12-08T09:00:00"));
  await page.addInitScript((seed) => { if (!localStorage.getItem("trainingLog.v1")) localStorage.setItem("trainingLog.v1", JSON.stringify(seed)); }, SEED);
  await page.goto(`http://localhost:${PORT}/index.html`);
  await page.waitForSelector("#tabs button");
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const tabs = await page.$$eval("#tabs button", (bs) => bs.map((b) => b.dataset.view));
  for (const t of tabs) {
    await page.click(`#tabs [data-view="${t}"]`);
    await page.waitForTimeout(150);
    const text = await page.textContent(`#p-${t}`);
    if (!text.trim()) errors.push(`tab ${t} is empty`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${t}.png`, fullPage: true });
  }
  const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem("trainingLog.v1")).version);
  if (migrated !== 2) errors.push(`stored version is ${migrated}, expected 2`);
  await browser.close();
  server.close();
  if (errors.length) { console.error("E2E FAILED:\n" + errors.join("\n")); process.exit(1); }
  console.log(`E2E OK: ${tabs.length} tabs${SHOTS ? `, screenshots in ${SHOTS}` : ""}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
