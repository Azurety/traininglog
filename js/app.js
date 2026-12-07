// Bootstrap: load data, mount every view, route between tabs, keep the date fresh.
import { createStore, KEY } from "./core/store.js";
import { setCustomExercises } from "./core/library.js";
import { todayStr, fmt, esc } from "./core/util.js";
import { ui, $, $$, toast } from "./ui/dom.js";
import hero from "./ui/hero.js";
import today from "./ui/today.js";
import lifts from "./ui/lifts.js";
import body from "./ui/body.js";
import review from "./ui/review.js";
import plan from "./ui/plan.js";
import settings from "./ui/settings.js";

// To add a tab: write a view module (see docs/ARCHITECTURE.md), import it,
// add it here and add a matching <section id="p-<id>"> to index.html.
const VIEWS = [today, lifts, body, review, plan, settings];

const store = createStore();
store.onError = () => toast("Couldn't save on this device. Storage may be full: export a backup.");
store.load();
setCustomExercises(store.state.custom);

let current = null, lastDay = todayStr();
const ctx = { store, go, today: todayStr };
Object.assign(ui, ctx);

let lastErr = 0;
function report(err, where = "") {
  console.error(where, err);
  if (Date.now() - lastErr > 10000) { lastErr = Date.now(); toast(`Something went wrong${where ? ` in ${where}` : ""}. Your data is safe.`); }
}
const safe = (fn, where) => { try { return fn(); } catch (e) { report(e, where); } };

function renderHeader() {
  $("#today-label").textContent = fmt(todayStr());
  safe(() => hero.render(ctx), "the header");
}

function renderCurrent() {
  const v = VIEWS.find((x) => x.id === current);
  if (v) safe(() => v.render(ctx), v.title);
}

/** Switch to a view, optionally with params (e.g. go("lifts", { ex: "Back squat" })). */
function go(id, params) {
  const v = VIEWS.find((x) => x.id === id) || VIEWS[0];
  const changed = current !== v.id;
  current = v.id;
  $$("#tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v.id)));
  $$(".pane").forEach((p) => p.classList.toggle("on", p.id === `p-${v.id}`));
  if (v.show) safe(() => v.show(ctx, params || {}), v.title);
  renderCurrent();
  if (location.hash !== `#${v.id}`) history.replaceState(null, "", `#${v.id}`);
  if (changed) {
    const tabs = $("#tabs");
    if (tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({ block: "start" });
  }
}

// Tabs
$("#tabs").innerHTML = VIEWS.map((v) => `<button type="button" role="tab" data-view="${v.id}" aria-controls="p-${v.id}" aria-selected="false">${esc(v.title)}</button>`).join("");
$("#tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) go(b.dataset.view); });
$("#tabs").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  const i = VIEWS.findIndex((v) => v.id === current), n = (i + (e.key === "ArrowRight" ? 1 : -1) + VIEWS.length) % VIEWS.length;
  go(VIEWS[n].id); $(`#tabs [data-view="${VIEWS[n].id}"]`).focus();
});

// Mount
safe(() => hero.mount($("#hero"), ctx), "the header");
VIEWS.forEach((v) => {
  const el = $(`#p-${v.id}`);
  try { v.mount(el, ctx); } catch (e) { report(e, v.title); el.innerHTML = `<p class="empty">This section failed to load.</p>`; }
});

// Re-render after every change. Custom exercises must be refreshed first.
store.subscribe(() => { setCustomExercises(store.state.custom); renderHeader(); renderCurrent(); });

// Another tab or window saved: take its data, so this one doesn't overwrite it.
window.addEventListener("storage", (e) => {
  if (e.key === KEY || e.key === null) safe(() => store.reload(), "syncing");
});

// New day while the app was open (or resumed from the background).
function checkDay() {
  if (todayStr() === lastDay) return;
  lastDay = todayStr();
  VIEWS.forEach((v) => v.dayChanged && safe(() => v.dayChanged(ctx), v.title));
  renderHeader(); renderCurrent();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkDay(); });
setInterval(checkDay, 60000);

window.addEventListener("error", (e) => report(e.error || e.message));
window.addEventListener("unhandledrejection", (e) => report(e.reason));

renderHeader();
go((location.hash || "").slice(1) || "today");

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
