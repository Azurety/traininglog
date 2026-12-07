// "More" tab: training block and deload, rest timer, logging, plates, goal,
// backup, help and about. Every setting saves as soon as it changes.
import { esc, fmt, fmtShort, mondayOf, shift, clamp, plural, kgStr, isNum, daysBetween } from "../core/util.js";
import * as program from "../core/program.js";
import { $, on, toast, confirmAsk, download } from "./dom.js";
import { startRest } from "./timer.js";

const PLATES = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5];
const REST_CHOICES = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
const STYLES = [["volume", "Fewer sets"], ["intensity", "Lighter loads"], ["both", "Both"]];
const EXPORT_KEY = "trainingLog.lastExport";   // the one allowed direct localStorage use: a reminder date

let ctx = null, root = null;
const last = {};
let pointerDown = false, deferNext = false;   // see plan.js: keep taps and focus changes from losing their target
const state = () => ctx.store.state;
const cyc = (s) => s.settings.cycle;

// ---------- fields ----------
/** Resize the custom effort list when the block length changes. */
function fitRir(c) {
  if (!c.rir) return;
  const n = c.length - 1;
  c.rir = Array.from({ length: n }, (_, i) => c.rir[i] ?? c.rir[c.rir.length - 1]);
}

// Number fields: bounds and how they are stored.
const NUMS = {
  length: { min: 3, max: 8, step: 1, get: (s) => cyc(s).length, set: (s, v) => { cyc(s).length = v; fitRir(cyc(s)); } },
  setsPct: { min: 30, max: 80, step: 10, get: (s) => cyc(s).setsPct, set: (s, v) => { cyc(s).setsPct = v; } },
  loadPct: { min: 70, max: 95, step: 5, get: (s) => cyc(s).loadPct, set: (s, v) => { cyc(s).loadPct = v; } },
  deloadRir: { min: 3, max: 5, step: 1, get: (s) => cyc(s).deloadRir, set: (s, v) => { cyc(s).deloadRir = v; } }
};
// Checkboxes.
const BOOLS = {
  enabled: { get: (s) => cyc(s).enabled, set: (s, v) => { cyc(s).enabled = v; } },
  restAuto: { get: (s) => s.settings.rest.auto, set: (s, v) => { s.settings.rest.auto = v; } },
  restSound: { get: (s) => s.settings.rest.sound, set: (s, v) => { s.settings.rest.sound = v; } },
  restVibrate: { get: (s) => s.settings.rest.vibrate, set: (s, v) => { s.settings.rest.vibrate = v; } },
  showRir: { get: (s) => s.settings.showRir, set: (s, v) => { s.settings.showRir = v; } },
  showPartials: { get: (s) => s.settings.showPartials, set: (s, v) => { s.settings.showPartials = v; } },
  warmups: { get: (s) => s.settings.warmups, set: (s, v) => { s.settings.warmups = v; } }
};

const update = (fn) => ctx.store.update(fn);

/** Training weeks' effort for the block with the current length, auto-calculated. */
function autoRirs(c, today) {
  const start = mondayOf(today), auto = { ...c, rir: null, overrides: {}, starts: [start] };
  return Array.from({ length: c.length - 1 }, (_, i) => program.cycleWeek(auto, shift(start, 7 * i)).rir);
}

// ---------- training block ----------
function stepper(f, value, label) {
  return `<div class="stepper" role="group" aria-label="${esc(label)}">
    <button type="button" data-act="step" data-f="${f}" data-dir="-1" aria-label="Less ${esc(label)}">−</button>
    <input type="number" inputmode="numeric" data-f="${f}" value="${value}" aria-label="${esc(label)}" min="${NUMS[f].min}" max="${NUMS[f].max}" step="${NUMS[f].step}">
    <button type="button" data-act="step" data-f="${f}" data-dir="1" aria-label="More ${esc(label)}">+</button>
  </div>`;
}

const toggle = (f, label, on_) => `<label class="toggle"><input type="checkbox" data-f="${f}"${on_ ? " checked" : ""}> ${esc(label)}</label>`;
const row = (label, control, hint = "") => `<div class="set-row-line"><div><span class="set-label">${esc(label)}</span>${hint ? `<span class="muted">${esc(hint)}</span>` : ""}</div>${control}</div>`;

function effortHtml(c, today) {
  const auto = autoRirs(c, today), custom = !!c.rir;
  const inputs = custom ? `<div class="set-rirs">${(c.rir || []).map((v, i) => `<label>W${i + 1}<input type="number" inputmode="numeric" min="0" max="5" data-f="rirN" data-n="${i}" value="${v}" aria-label="Effort for training week ${i + 1}"></label>`).join("")}</div>` : "";
  return `<div class="field"><span class="label" id="set-eff">Effort per training week (reps in reserve)</span>
    <div class="seg" role="group" aria-labelledby="set-eff">
      <button type="button" data-act="effort" data-v="auto" aria-pressed="${!custom}">Auto</button>
      <button type="button" data-act="effort" data-v="custom" aria-pressed="${custom}">Custom</button>
    </div>
    <p class="muted">${custom ? "Set how many reps you keep in reserve each week." : `Auto: RIR ${auto.join(" → ")}`}</p>${inputs}</div>`;
}

function previewHtml(c, today) {
  const w = program.cycleWeek(c, today);
  const now = w.week ? `Week ${w.week} of ${w.length} · ${w.label}` : "Your block hasn't started yet";
  const next = w.deload ? "This week is the deload." : w.nextDeload ? `Next deload: week of ${fmt(w.nextDeload)}.` : "";
  return `<p class="note deload" role="status"><b>This week: ${esc(now)}</b>${esc(next)}</p>`;
}

function blockHtml() {
  const c = cyc(state()), today = ctx.today();
  const head = `<span class="kicker">Training block and deload</span>${toggle("enabled", "Use training blocks with a deload week", c.enabled)}`;
  if (!c.enabled) return `<section class="card">${head}<p class="muted">Off: every week uses the same effort and no deload is planned.</p></section>`;
  const start = program.blockWeeks(c, today)[0]?.weekStart || mondayOf(today);
  const sets = c.style !== "intensity", load = c.style !== "volume";
  return `<section class="card">${head}
    ${previewHtml(c, today)}
    ${row("Block length", stepper("length", c.length, "weeks"), `${plural(c.length - 1, "training week")} + 1 deload`)}
    <div class="field"><span class="label" id="set-style">Deload style</span>
      <div class="seg" role="group" aria-labelledby="set-style">${STYLES.map(([v, t]) => `<button type="button" data-act="style" data-v="${v}" aria-pressed="${c.style === v}">${t}</button>`).join("")}</div></div>
    ${sets ? row("Sets kept in deload", stepper("setsPct", c.setsPct, "percent of sets"), `${c.setsPct}% of your sets`) : ""}
    ${load ? row("Weight used in deload", stepper("loadPct", c.loadPct, "percent of weight"), `${c.loadPct}% of your working weight`) : ""}
    ${row("Deload effort (RIR)", stepper("deloadRir", c.deloadRir, "deload effort"), `Stop ${c.deloadRir} reps short`)}
    ${effortHtml(c, today)}
    <div class="field"><label for="set-start">Block start date</label><input id="set-start" type="date" data-f="start" value="${esc(start)}">
      <span class="muted">Snaps to a Monday. Changing it relabels past weeks.</span></div>
  </section>`;
}

// ---------- rest, logging, plates, goal ----------
function restOptions(v) {
  const list = REST_CHOICES.includes(v) ? REST_CHOICES : [...REST_CHOICES, v].sort((a, b) => a - b);
  return list.map((s) => `<option value="${s}"${s === v ? " selected" : ""}>${s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`}</option>`).join("");
}

function restHtml() {
  const r = state().settings.rest;
  return `<section class="card"><span class="kicker">Rest timer</span>
    <div class="field"><label for="set-rest">Default rest</label><select id="set-rest" data-f="restDefault">${restOptions(r.default)}</select></div>
    <div class="stack">${toggle("restAuto", "Start the timer after each set", r.auto)}${toggle("restSound", "Sound", r.sound)}${toggle("restVibrate", "Vibration", r.vibrate)}</div>
    <div class="row" style="margin-top:10px"><button type="button" class="btn small ghost" data-act="test-rest">Test</button></div>
  </section>`;
}

function loggingHtml() {
  const s = state().settings;
  return `<section class="card"><span class="kicker">Logging</span><div class="stack">
    ${toggle("showRir", "Show the effort (RIR) picker on sets", s.showRir)}
    ${toggle("showPartials", "Show the partial reps field", s.showPartials)}
    ${toggle("warmups", "Suggest warm-up sets for barbell lifts", s.warmups)}</div></section>`;
}

function platesHtml() {
  const s = state().settings, all = [...new Set([...PLATES, ...s.plates])].sort((a, b) => b - a);
  return `<section class="card"><span class="kicker">Barbell and plates</span>
    <div class="field"><label for="set-bar">Bar weight (kg)</label><input id="set-bar" type="number" inputmode="decimal" min="0" step="0.5" data-f="barKg" value="${kgStr(s.barKg)}"></div>
    <span class="muted">Plates you have (kg, each side)</span>
    <div class="set-plates" role="group" aria-label="Available plates">${all.map((p) => `<button type="button" class="chip" data-act="plate" data-v="${p}" aria-pressed="${s.plates.includes(p)}">${kgStr(p)}</button>`).join("")}</div>
  </section>`;
}

function goalHtml() {
  const g = state().settings.goalKg;
  return `<section class="card"><span class="kicker">Goal</span>
    <div class="field"><label for="set-goal">Goal weight (kg)</label><input id="set-goal" type="number" inputmode="decimal" min="0" step="0.1" data-f="goalKg" value="${g == null ? "" : kgStr(g)}" placeholder="No goal"></div>
    <span class="muted">Leave blank for no goal.</span></section>`;
}

// ---------- backup ----------
function lastExport() { try { return localStorage.getItem(EXPORT_KEY); } catch (e) { return null; } }

function backupHtml() {
  const d = lastExport(), today = ctx.today();
  const age = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? daysBetween(d, today) : null;
  const stale = age == null || age > 14;
  const when = age == null ? "never" : fmtShort(d);
  const remind = stale ? `<p class="note warn" role="status">${age == null ? "You haven't exported a backup yet." : `It's been ${plural(age, "day")} since your last backup.`} Your data lives only on this phone, so export a copy now and then.</p>` : "";
  return `<section class="card"><span class="kicker">Backup</span>
    ${remind}
    <p class="muted">Last backup: ${esc(when)}</p>
    <div class="row">
      <button type="button" class="btn small" data-act="export">Export backup</button>
      <label class="btn small ghost" for="set-import">Import backup</label>
      <input id="set-import" class="vh" type="file" accept="application/json,.json" data-f="import">
    </div>
    <p class="muted">Importing adds anything missing and keeps what you already have. On an empty phone it restores everything, including your plan and settings.</p>
    <div class="row" style="margin-top:14px"><button type="button" class="btn small danger" data-act="wipe">Delete all data</button></div>
  </section>`;
}

function exportBackup() {
  const today = ctx.today();
  download(`training-backup-${today}.json`, JSON.stringify(ctx.store.exportData(), null, 2));
  try { localStorage.setItem(EXPORT_KEY, today); } catch (e) { /* ignore */ }
  toast("Backup saved to your downloads.");
  render();
}

async function importBackup(file) {
  if (!file) return;
  try {
    const sum = ctx.store.importData(JSON.parse(await file.text()));
    const what = `${plural(sum.lifts, "lift")}, ${plural(sum.days, "day")}, ${plural(sum.body, "body entry", "body entries")}`;
    toast(sum.restored ? `Backup restored: ${what}, plan and settings.` : `Added ${what}. Your plan, settings and existing entries were kept.`);
  } catch (e) {
    toast("That file isn't a Training Log backup. Pick a file you exported from this app.");
  }
}

async function wipeAll() {
  const yes = await confirmAsk("This permanently deletes every workout, body entry, note, custom exercise and your plan from this phone. Export a backup first if you might want it back. This cannot be undone.", { title: "Delete all data?", ok: "Delete everything" });
  if (!yes) return;
  ctx.store.wipe();
  toast("All data deleted.");
}

// ---------- help and about ----------
const HELP = `<section class="card"><span class="kicker">Help</span><h3>How the plan adapts</h3>
  <p><b>Blocks and the deload week.</b> Training runs in blocks of a few weeks. Effort rises week by week, then one lighter deload week lets you recover before the next block.</p>
  <p><b>Effort is RIR.</b> Reps in reserve: how many more reps you could have done. RIR 2 means you stopped with two left in the tank.</p>
  <p><b>Double progression.</b> Each exercise has a rep range. When you hit the top of the range on every set, add a little weight and start at the bottom again.</p>
  <p><b>Partial reps.</b> They are logged separately and never count toward reps, volume, e1RM or PRs.</p>
  <p><b>Why deloads help.</b> Fatigue drops while your fitness stays. You come back fresher and usually lift more.</p></section>`;

const ABOUT = `<section class="card"><span class="kicker">Install and about</span>
  <h3>Install on your phone</h3>
  <p>In Chrome, tap the ⋮ menu, then <b>Add to Home screen</b> or <b>Install app</b>. It then opens full screen and works offline.</p>
  <h3>Training Log 3.0</h3>
  <p class="muted">Private and offline. Your data stays on this device. <a href="https://github.com/Azurety/traininglog" target="_blank" rel="noopener">github.com/Azurety/traininglog</a></p></section>`;

// ---------- rendering ----------
const SECTIONS = [["block", blockHtml], ["rest", restHtml], ["logging", loggingHtml], ["plates", platesHtml], ["goal", goalHtml], ["backup", backupHtml], ["help", () => HELP], ["about", () => ABOUT]];
const typing = (el) => !!document.activeElement && el.contains(document.activeElement) && document.activeElement.matches("input:not([type=checkbox]):not([type=file]), textarea, select");

/** Re-render each section unless its HTML is unchanged or the user is typing in it. */
function renderNow() {
  SECTIONS.forEach(([id, build]) => {
    const el = $(`#set-sec-${id}`, root);
    if (!el || typing(el) || pointerDown) return;
    const html = build();
    if (html === last[id]) return;
    last[id] = html;
    el.innerHTML = html;
  });
}

function render() {
  if (deferNext) { deferNext = false; setTimeout(renderNow, 0); return; }
  renderNow();
}

// ---------- events ----------
function setNum(f, raw) {
  const n = NUMS[f], v = Number(raw);
  if (!Number.isFinite(v) || raw === "") return;
  const val = clamp(Math.round(v / n.step) * n.step, n.min, n.max);
  update((s) => n.set(s, val));
}

async function setStart(value) {
  if (!value) { renderNow(); return; }
  const m = mondayOf(value);
  const yes = await confirmAsk(`Start the block on Monday ${fmt(m)}? Weeks before it get new labels, and any "deload this week" changes are cleared.`, { title: "Change the start date?", ok: "Change start" });
  if (yes) update((s) => { cyc(s).starts = [m]; cyc(s).overrides = {}; });
  else { last.block = null; renderNow(); }
}

function setEffort(mode) {
  update((s) => { const c = cyc(s); c.rir = mode === "auto" ? null : autoRirs(c, ctx.today()); });
}

function onField(el) {
  const f = el.dataset.f;
  if (NUMS[f]) setNum(f, el.value);
  else if (BOOLS[f]) update((s) => BOOLS[f].set(s, el.checked));
  else if (f === "rirN") update((s) => { const c = cyc(s); if (c.rir && isNum(el.value)) c.rir[Number(el.dataset.n)] = clamp(Math.round(Number(el.value)), 0, 5); });
  else if (f === "restDefault") update((s) => { s.settings.rest.default = Number(el.value); });
  else if (f === "barKg") { if (isNum(el.value)) update((s) => { s.settings.barKg = Math.max(0, Number(el.value)); }); }
  else if (f === "goalKg") update((s) => { s.settings.goalKg = isNum(el.value) && Number(el.value) > 0 ? Number(el.value) : null; });
  else if (f === "start") setStart(el.value);
  else if (f === "import") { importBackup(el.files[0]); el.value = ""; }
}

const ACTIONS = {
  step: (el) => { const f = el.dataset.f; update((s) => NUMS[f].set(s, clamp(NUMS[f].get(s) + Number(el.dataset.dir) * NUMS[f].step, NUMS[f].min, NUMS[f].max))); },
  style: (el) => update((s) => { cyc(s).style = el.dataset.v; }),
  effort: (el) => setEffort(el.dataset.v),
  plate: (el) => update((s) => {
    const p = Number(el.dataset.v), has = s.settings.plates.includes(p);
    s.settings.plates = (has ? s.settings.plates.filter((x) => x !== p) : [...s.settings.plates, p]).sort((a, b) => b - a);
  }),
  "test-rest": () => startRest(5, "Test"),
  export: exportBackup,
  wipe: wipeAll
};

export default {
  id: "settings",
  title: "More",
  mount(el, c) {
    ctx = c; root = el;
    el.innerHTML = SECTIONS.map(([id]) => `<div id="set-sec-${id}"></div>`).join("");
    on(el, "click", "[data-act]", (e, b) => { const f = ACTIONS[b.dataset.act]; if (f) f(b); });
    on(el, "change", "[data-f]", (e, b) => { deferNext = true; onField(b); deferNext = false; });
    el.addEventListener("focusout", (e) => { if (!e.relatedTarget) setTimeout(renderNow, 0); });
    el.addEventListener("pointerdown", () => { pointerDown = true; });
    const released = () => { if (pointerDown) { pointerDown = false; setTimeout(renderNow, 0); } };
    document.addEventListener("pointerup", released);
    document.addEventListener("pointercancel", released);
  },
  render
};
