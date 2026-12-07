// Lifts tab: log sets for an exercise, see the next-session suggestion, progress and history.
import { esc, fmt, kgStr, int, uid, isNum, plural, secStr, byDate } from "../core/util.js";
import { exerciseOrStub, canonicalName } from "../core/library.js";
import * as program from "../core/program.js";
import * as progression from "../core/progression.js";
import { $, h, on, toast } from "./dom.js";
import { pickExercise } from "./picker.js";
import { openGuide } from "./guide.js";
import { startRest } from "./timer.js";
import { lineChart, autoChart } from "./chart.js";

// ---------- state ----------
// rows: the set editor (strings from the inputs); editing: id of the lift being edited, or null.
const V = { ex: "", date: "", auto: true, rows: [], dirty: false, editing: null, msg: "", metric: "e1rm", only: false, pages: 1, sig: "", chart: null };
let ctx, root, redrawChart;

const PAGE = 30;
// Progress metrics per exercise kind: [key in liftSeries, button label, unit].
const METRICS = {
  weight: [["e1rm", "e1RM", "kg"], ["top", "Top set", "kg"], ["volume", "Volume", "kg"], ["reps", "Reps", "reps"]],
  bodyweight: [["bestReps", "Best set", "reps"], ["reps", "Total reps", "reps"], ["top", "Added kg", "kg"]],
  band: [["bestReps", "Best set", "reps"], ["reps", "Total reps", "reps"]],
  time: [["bestSec", "Longest set", "s"], ["secs", "Total time", "s"]],
  cardio: [["min", "Minutes", "min"], ["km", "Distance", "km"]]
};
const metricsFor = (kind) => METRICS[kind] || METRICS.weight;
const RESTS = [[60, "1:00"], [90, "1:30"], [120, "2:00"], [180, "3:00"]];
const RIRS = [0, 1, 2, 3, 4, 5];
const store = () => ctx.store;
const canon = (n) => canonicalName(n);
const kindOf = () => exerciseOrStub(V.ex).kind || "weight";
const round1 = (v) => Math.round(v * 10) / 10;

// ---------- set text ----------
/** Plain text for one set: "60 × 8", "BW+10 × 8", "8 + 3p @2", "30 s", "25 min". */
function setText(s, kind) {
  const kg = Number(s.kg) || 0, r = Number(s.r) || 0, sec = Number(s.sec) || 0;
  let t;
  if (sec > 0 && r === 0) {
    if (kind === "cardio") t = `${kgStr(round1(sec / 60))} min${Number(s.km) > 0 ? ` · ${kgStr(s.km)} km` : ""}`;
    else t = `${secStr(sec)}${kg > 0 ? ` + ${kgStr(kg)} kg` : ""}`;
  } else {
    const base = kind === "bodyweight" ? (kg > 0 ? `BW+${kgStr(kg)}` : "BW") : kind === "band" ? "Band" : kgStr(kg);
    t = `${base} × ${r}`;
  }
  if (Number(s.partials) > 0) t += ` + ${s.partials}p`;
  if (isNum(s.rir)) t += ` @${s.rir}`;
  return s.warmup ? `W ${t}` : t;
}
const setsHtml = (sets, kind) => sets.map((s) => `<span class="lf-s${s.warmup ? " w" : ""}">${esc(setText(s, kind))}</span>`).join(" · ");

/** Last-time summary of the working sets: "60 × 8, 8, 8, 8 · 62.5 × 6". */
function lastText(lift, kind) {
  const ws = progression.workingSets(lift);
  if (kind !== "weight") return ws.map((s) => setText(s, kind)).join(", ");
  const groups = [];
  ws.forEach((s) => {
    const g = groups.at(-1);
    if (g && g.kg === (Number(s.kg) || 0)) g.sets.push(s); else groups.push({ kg: Number(s.kg) || 0, sets: [s] });
  });
  return groups.map((g) => `${kgStr(g.kg)} × ${g.sets.map((s) => `${s.r}${Number(s.partials) > 0 ? ` + ${s.partials}p` : ""}`).join(", ")}`).join(" · ");
}

// ---------- suggestion and prefill ----------
/** The slot to progress (today's plan, or a made-up one) and its suggestion for the chosen date. */
function suggestion() {
  const state = store().state, date = V.date, kind = kindOf();
  const planned = program.slotsFor(state, date).find((s) => canon(s.ex) === canon(V.ex));
  let slot = planned;
  if (!slot) {
    const last = progression.lastSession(state, V.ex, date);
    const raw = { ex: V.ex, sets: (last && progression.workingSets(last).length) || 3 };
    if (["weight", "bodyweight", "band"].includes(kind)) raw.reps = [8, 12];
    slot = { ...program.parseSlot(raw), follows: false };
  }
  const week = program.cycleWeek(state.settings.cycle, date);
  return { slot, planned: !!planned, sug: progression.suggest(state, slot, date, week) };
}

const blankRow = () => ({ kg: "", r: "", sec: "", min: "", km: "", partials: "", rir: "", warmup: false });

/** Editor row from a stored set. */
function toRow(s) {
  const sec = Number(s.sec) || 0, isCardioMin = sec > 0 && !(Number(s.r) > 0);
  return {
    kg: Number(s.kg) > 0 ? kgStr(s.kg) : "", r: Number(s.r) > 0 ? String(s.r) : "", sec: sec ? String(sec) : "", min: isCardioMin ? kgStr(round1(sec / 60)) : "",
    km: Number(s.km) > 0 ? kgStr(s.km) : "", partials: Number(s.partials) > 0 ? String(s.partials) : "", rir: isNum(s.rir) ? String(s.rir) : "", warmup: !!s.warmup
  };
}

/** Starting rows: the suggestion x its target, or a copy of the last session. */
function prefill() {
  const state = store().state, kind = kindOf();
  const { sug } = suggestion();
  const n = Math.max(1, sug.sets || 3);
  const make = (patch) => Array.from({ length: n }, () => ({ ...blankRow(), ...patch }));
  if (kind === "time" && sug.targetSec) return make({ sec: String(sug.targetSec), kg: sug.kg > 0 ? kgStr(sug.kg) : "" });
  if ((kind === "weight" || kind === "bodyweight" || kind === "band") && sug.targetReps) {
    const last = progression.lastSession(state, V.ex, V.date);
    const kg = kind === "band" ? "" : sug.kg > 0 ? kgStr(sug.kg) : kind === "weight" && last && progression.liftStats(last).top > 0 && sug.action !== "new" ? kgStr(progression.liftStats(last).top) : "";
    return make({ kg, r: String(sug.targetReps) });
  }
  const last = progression.lastSession(state, V.ex, V.date);
  const rows = last ? progression.workingSets(last).map(toRow) : [];
  return rows.length ? rows : [blankRow()];
}

// ---------- editor ----------
const FIELDS = {
  kg: { key: "kg", label: "kg", step: "0.5", mode: "decimal" },
  plus: { key: "kg", label: "+kg", step: "0.5", mode: "decimal" },
  r: { key: "r", label: "Reps", step: "1", mode: "numeric" },
  sec: { key: "sec", label: "Sec", step: "1", mode: "numeric" },
  min: { key: "min", label: "Minutes", step: "1", mode: "decimal" },
  km: { key: "km", label: "km", step: "0.1", mode: "decimal" },
  partials: { key: "partials", label: "Partial", step: "1", mode: "numeric" }
};

/** Input columns for the exercise kind, honouring the RIR and partials settings. */
function fieldsFor(kind) {
  const st = store().state.settings;
  const tail = [...(st.showPartials ? [FIELDS.partials] : []), ...(st.showRir ? ["rir"] : [])];
  if (kind === "bodyweight") return [FIELDS.plus, FIELDS.r, ...tail];
  if (kind === "band") return [FIELDS.r, ...tail];
  if (kind === "time") return [FIELDS.sec, FIELDS.plus, ...(st.showRir ? ["rir"] : [])];
  if (kind === "cardio") return [FIELDS.min, FIELDS.km];
  return [FIELDS.kg, FIELDS.r, ...tail];
}

function inputHtml(f, row, i) {
  if (f === "rir") return `<select data-f="rir" aria-label="Reps in reserve, set ${i + 1}"><option value="">RIR</option>${RIRS.map((n) => `<option value="${n}"${String(row.rir) === String(n) ? " selected" : ""}>${n}</option>`).join("")}</select>`;
  const label = `${f.label === "+kg" ? "Added weight (kg)" : f.label === "Minutes" ? "Minutes" : f.label} set ${i + 1}`;
  return `<input data-f="${f.key}" type="number" inputmode="${f.mode}" min="0" step="${f.step}" value="${esc(row[f.key])}" placeholder="${f.label === "+kg" ? "0" : ""}" aria-label="${esc(label)}">`;
}

/** Rebuild the set rows. Only called when the structure changes, never while typing. */
function drawSets() {
  const kind = kindOf(), fields = fieldsFor(kind), box = $("#lf-sets", root);
  const cols = `2.6em ${fields.map((f) => (f === "rir" ? "58px" : "minmax(0, 1fr)")).join(" ")} 40px`;
  box.style.setProperty("--cols", cols);
  const head = `<div class="set-head"><span></span>${fields.map((f) => `<span>${f === "rir" ? "RIR" : esc(f.label)}</span>`).join("")}<span></span></div>`;
  const rows = V.rows.map((row, i) => {
    const n = kind === "cardio" ? `<span class="n">${i + 1}</span>` : `<button type="button" class="lf-n" data-lf="warm" aria-pressed="${row.warmup}" aria-label="Set ${i + 1}: ${row.warmup ? "warm-up" : "working set"}. Tap to toggle warm-up">${row.warmup ? "W" : i + 1}</button>`;
    return `<div class="set-row${row.warmup ? " warmup" : ""}" data-i="${i}">${n}${fields.map((f) => inputHtml(f, row, i)).join("")}<button type="button" class="x" data-lf="rm" aria-label="Remove set ${i + 1}">×</button></div>`;
  }).join("");
  box.innerHTML = head + rows;
  V.sig = editorSig();
  const hint = $("#lf-hint", root);
  hint.hidden = kind === "cardio";
  $("#lf-warmups", root).hidden = !canWarmup();
}
const editorSig = () => { const st = store().state.settings; return [kindOf(), st.showRir, st.showPartials].join("|"); };

/** Whether "Add warm-ups" makes sense (barbell lift with a known target weight). */
function canWarmup() {
  const e = exerciseOrStub(V.ex), st = store().state.settings;
  return st.warmups && e.kind === "weight" && e.equipment === "barbell" && !V.editing && !V.rows.some((r) => r.warmup) && Number(V.rows.find((r) => !r.warmup)?.kg) >= st.barKg + 10;
}

function addWarmups() {
  const st = store().state.settings, target = Number(V.rows.find((r) => !r.warmup)?.kg);
  const inc = exerciseOrStub(V.ex).increment > 0 ? exerciseOrStub(V.ex).increment : 2.5;
  const ws = progression.warmupSets(target, { barKg: st.barKg, step: inc }).map(toRow);
  if (!ws.length) return;
  V.rows = [...ws, ...V.rows]; V.dirty = true;
  drawSets();
}

/** Validate the rows and turn them into stored sets, or return an error string. */
function cleanRows() {
  const kind = kindOf(), out = [];
  for (const row of V.rows) {
    const vals = ["kg", "r", "sec", "min", "km", "partials", "rir"].map((k) => row[k]).filter((v) => v !== "" && v != null);
    if (vals.some((v) => !isNum(v) || Number(v) < 0)) return "Numbers can't be negative.";
    const n = (k) => Number(row[k]) || 0;
    let s = null;
    if (kind === "cardio") { if (n("min") > 0) { s = { kg: 0, r: 0, sec: Math.round(n("min") * 60) }; if (n("km") > 0) s.km = n("km"); } }
    else if (kind === "time") { if (n("sec") > 0) s = { kg: n("kg"), r: 0, sec: Math.round(n("sec")) }; }
    else if (n("r") > 0) s = { kg: kind === "band" ? 0 : n("kg"), r: Math.round(n("r")) };
    if (!s) continue;
    if (row.rir !== "" && kind !== "cardio") s.rir = n("rir");
    if (n("partials") > 0 && kind !== "cardio" && kind !== "time") s.partials = Math.round(n("partials"));
    if (row.warmup && kind !== "cardio") s.warmup = true;
    out.push(s);
  }
  if (!out.length) return kind === "time" ? "Add at least one set with a time." : kind === "cardio" ? "Add the minutes first." : "Add at least one set with reps.";
  return out;
}

function say(msg, isError = false) {
  V.msg = msg;
  const el = $("#lf-msg", root);
  el.textContent = msg;
  el.classList.toggle("err", isError);
}

/** Save a new lift, or update the one being edited. */
function save() {
  const today = ctx.today();
  if (!V.ex) return say("Choose an exercise first.", true);
  if (!V.date || V.date > today) return say("Pick a date that is today or earlier.", true);
  const sets = cleanRows();
  if (typeof sets === "string") return say(sets, true);
  const editing = V.editing, id = editing || uid();
  const deload = !editing && suggestion().sug.deload;
  store().update((s) => {
    const lift = editing ? s.lifts.find((l) => l.id === editing) : null;
    if (lift) { lift.ex = V.ex; lift.date = V.date; lift.sets = sets; }
    else s.lifts.push({ id, ex: V.ex, date: V.date, ts: Date.now(), sets, ...(deload ? { deload: true } : {}) });
  });
  const pr = progression.prMap(store().state.lifts).has(id);
  const savedDate = V.date;
  // After editing an old entry, go back to logging today.
  if (editing) { V.date = today; V.auto = true; }
  V.editing = null; V.dirty = false; V.rows = prefill();
  drawSets(); render();
  say(`${editing ? "Updated" : "Saved"} ${fmt(savedDate)}${pr ? " · New PR" : ""}`);
}

function startEdit(id) {
  const lift = store().state.lifts.find((l) => l.id === id);
  if (!lift) return;
  V.editing = id; V.ex = lift.ex; V.date = lift.date; V.auto = lift.date === ctx.today();
  V.rows = lift.sets.map(toRow); V.dirty = false;
  say("");
  drawSets(); render();
  $("#lf-editor", root).scrollIntoView({ block: "start", behavior: "smooth" });
}

function cancelEdit() {
  V.editing = null; V.dirty = false; V.date = ctx.today(); V.auto = true; V.rows = prefill();
  say("");
  drawSets(); render();
}

/** Change exercise and/or date and start from a fresh prefill (unless a lift is being edited). */
function retarget(patch) {
  Object.assign(V, patch);
  if (!V.editing && (patch.ex || !V.dirty)) { V.rows = prefill(); V.dirty = false; }
  if (patch.ex) say("");
  drawSets(); render();
}

function removeLift(id) {
  let removed = null, index = -1;
  store().update((s) => { index = s.lifts.findIndex((l) => l.id === id); if (index >= 0) removed = s.lifts.splice(index, 1)[0]; });
  if (!removed) return;
  if (V.editing === id) { V.editing = null; V.rows = prefill(); drawSets(); }
  toast(`Deleted ${removed.ex} · ${fmt(removed.date)}`, { action: "Undo", onAction: () => store().update((s) => { s.lifts.splice(Math.min(index, s.lifts.length), 0, removed); }) });
}

// ---------- render ----------
function renderSuggestion() {
  const kind = kindOf(), st = store().state.settings, { sug, planned } = suggestion();
  const last = progression.lastSession(store().state, V.ex, V.date);
  const LABEL = { new: "First time", repeat: "Repeat", increase: "Go up", reduce: "Ease off", harder: "Make it harder", deload: "Deload" };
  const load = kind === "weight" ? (sug.kg > 0 ? `${kgStr(sug.kg)} kg` : "pick a weight") : kind === "bodyweight" && sug.kg > 0 ? `+${kgStr(sug.kg)} kg` : kind === "time" && sug.targetSec ? `${sug.targetSec} s` : "";
  const parts = [load, sug.display].filter(Boolean);
  let plates = "";
  if (exerciseOrStub(V.ex).equipment === "barbell" && kind === "weight" && sug.kg > st.barKg) {
    const p = progression.platesFor(sug.kg, st.barKg, st.plates);
    plates = `<p class="muted lf-plates">Per side: ${p.perSide.length ? esc(p.perSide.map(kgStr).join(" + ")) : "just the bar"}${p.remainder > 0 ? ` (closest loadable: ${esc(kgStr(p.total))} kg)` : ""}</p>`;
  }
  $("#lf-sug", root).innerHTML = `
    <span class="kicker">${planned ? "Planned today" : "Suggestion"} · ${esc(LABEL[sug.action] || "Next")}</span>
    <p class="lf-next"><b>Next: ${esc(parts[0] || "")}</b>${parts.length > 1 ? ` · ${esc(parts.slice(1).join(" · "))}` : ""}</p>
    <p class="muted">${esc(sug.reason)}</p>${plates}
    ${last ? `<p class="lf-last"><span class="muted">Last time (${esc(fmt(last.date))}):</span> ${esc(lastText(last, kind))}</p>` : `<p class="muted">No earlier sessions for this exercise.</p>`}
    ${V.editing ? "" : `<button type="button" class="btn ghost small" data-lf="fill">Fill from suggestion</button>`}`;
}

function renderEditorBar() {
  const editing = !!V.editing;
  $("#lf-editing", root).hidden = !editing;
  $("#lf-save", root).hidden = editing;
  $("#lf-update", root).hidden = !editing;
  $("#lf-cancel", root).hidden = !editing;
  if (editing) $("#lf-editing", root).textContent = `Editing ${V.ex} · ${fmt(V.date)}`;
  $("#lf-warmups", root).hidden = !canWarmup();
}

function renderProgress() {
  const state = store().state, series = progression.liftSeries(state, V.ex), kind = kindOf();
  const list = metricsFor(kind);
  if (!list.some((x) => x[0] === V.metric)) V.metric = list[0][0];
  const [m, label, unit] = list.find((x) => x[0] === V.metric);
  const pts = series.map((p) => ({ date: p.date, value: p[m] })).filter((p) => p.value > 0);
  const f = unit === "s" ? (v) => secStr(Math.round(v)) : unit === "km" ? (v) => String(round1(v)) : m === "volume" || unit === "reps" || unit === "min" ? (v) => int(v) : (v) => kgStr(round1(v));
  const unitText = unit === "s" ? "" : ` ${unit}`;
  V.chart = { pts, f, label };
  const seg = $("#lf-metrics", root), sig = list.map((x) => x[0]).join();
  if (seg.dataset.sig !== sig) { seg.dataset.sig = sig; seg.innerHTML = list.map(([k, t]) => `<button type="button" data-metric="${k}" aria-pressed="false">${t}</button>`).join(""); }
  seg.querySelectorAll("[data-metric]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.metric === m)));

  let trend = "";
  if (pts.length >= 2) {
    const d = pts.at(-1).value - pts[0].value;
    const arrow = Math.abs(d) < 0.05 ? "No change" : `${d > 0 ? "▲ +" : "▼ −"}${f(Math.abs(d))}${unitText}`;
    trend = `${arrow} since ${fmt(pts[0].date)} · ${plural(pts.length, "session")}`;
  } else trend = pts.length ? "1 session logged so far." : "No sessions logged for this exercise yet.";
  $("#lf-trend", root).textContent = trend;

  const best = progression.bestE1rm(state, V.ex);
  $("#lf-e1rm-note", root).hidden = kind !== "weight";
  $("#lf-best", root).textContent = best && kind === "weight" ? `Best e1RM: ${kgStr(round1(best.value))} kg (${fmt(best.date)})` : "";

  // Rep records: for each distinct weight, the most reps done at it or heavier.
  const recs = [];
  progression.repRecords(state, V.ex).forEach((r) => { if (recs.length && recs.at(-1).kg === r.kg) recs[recs.length - 1] = r; else recs.push(r); });
  $("#lf-recs-wrap", root).hidden = !recs.length;
  $("#lf-recs", root).innerHTML = recs.map((r) => `<li title="${esc(fmt(r.date))}"><b>${r.reps}</b> · ${esc(kgStr(r.kg))} kg</li>`).join("");
  if (redrawChart) redrawChart();
}

function drawProgressChart() {
  const svg = $("#lf-chart", root), c = V.chart;
  if (!c) return;
  lineChart(svg, [{ points: c.pts, style: "main", label: c.label }], { format: c.f, empty: "The chart appears after two sessions", aria: `${c.label} for ${V.ex}`, minPad: 0.5 });
}

function renderHistory() {
  const state = store().state, prs = progression.prMap(state.lifts);
  let lifts = [...state.lifts].sort((a, b) => byDate(b, a));
  if (V.only) lifts = lifts.filter((l) => canon(l.ex) === canon(V.ex));
  const dates = [...new Set(lifts.map((l) => l.date))];
  const shown = dates.slice(0, PAGE * V.pages);
  const html = shown.map((date) => {
    const day = lifts.filter((l) => l.date === date), vol = day.reduce((n, l) => n + progression.liftStats(l).volume, 0);
    const tonnage = vol >= 1000 ? `${(vol / 1000).toFixed(1)} t` : vol > 0 ? `${int(vol)} kg` : "";
    const head = [fmt(date), plural(day.length, "exercise"), tonnage].filter(Boolean).join(" · ");
    const items = day.map((l) => `<li>
      <button type="button" class="lf-entry" data-lf="edit" data-id="${esc(l.id)}" aria-label="Edit ${esc(l.ex)} on ${esc(fmt(l.date))}"><span class="lf-name"><b>${esc(l.ex)}</b>${prs.has(l.id) ? ' <span class="pr">PR</span>' : ""}${l.deload ? ' <span class="badge deload">Deload</span>' : ""}</span><span class="lf-sets-line">${setsHtml(l.sets, exerciseOrStub(l.ex).kind)}</span></button>
      <button type="button" class="del" data-lf="del" data-id="${esc(l.id)}" aria-label="Delete ${esc(l.ex)} on ${esc(fmt(l.date))}">×</button></li>`).join("");
    return `<section class="lf-day"><h4>${esc(head)}</h4><ul class="log">${items}</ul></section>`;
  }).join("");
  $("#lf-hist", root).innerHTML = html || `<p class="empty">${V.only ? "Nothing logged for this exercise yet." : "No lifts yet. Log your first one above."}</p>`;
  const more = dates.length - shown.length;
  const btn = $("#lf-more", root);
  btn.hidden = more <= 0;
  btn.textContent = `Show more (${plural(more, "session")} left)`;
  $("#lf-only", root).checked = V.only;
}

function render() {
  if (!root) return;
  const today = ctx.today();
  if (V.auto && V.date !== today) { V.date = today; if (!V.editing && !V.dirty) V.rows = prefill(); drawSets(); }
  const dateEl = $("#lf-date", root);
  dateEl.max = today;
  if (dateEl.value !== V.date) dateEl.value = V.date;
  $("#lf-ex-name", root).textContent = V.ex || "Choose exercise";
  $("#lf-ex", root).setAttribute("aria-label", `Exercise: ${V.ex}. Change exercise`);
  if (editorSig() !== V.sig && !document.activeElement?.closest?.("#lf-sets")) drawSets();
  renderSuggestion(); renderEditorBar(); renderProgress(); renderHistory();
}

// ---------- mount ----------
const SKELETON = `
  <div class="lf-top">
    <button type="button" class="lf-ex" id="lf-ex"><span id="lf-ex-name"></span><span aria-hidden="true">▾</span></button>
    <button type="button" class="icon-btn" data-lf="guide" aria-label="Form guide">?</button>
  </div>
  <div class="field lf-date"><label for="lf-date">Date</label><input type="date" id="lf-date"></div>
  <div class="card lf-sug" id="lf-sug"></div>
  <div class="card" id="lf-editor">
    <div class="note" id="lf-editing" hidden></div>
    <div class="lf-sets" id="lf-sets"></div>
    <p class="muted small" id="lf-hint">Tap a set number to mark it as a warm-up. Warm-ups are not counted in stats.</p>
    <div class="row">
      <button type="button" class="btn ghost" data-lf="add">+ Set</button>
      <button type="button" class="btn ghost" id="lf-warmups" data-lf="warmups" hidden>Add warm-ups</button>
    </div>
    <div class="row lf-actions">
      <button type="button" class="btn big" id="lf-save" data-lf="save">Save lift</button>
      <button type="button" class="btn big" id="lf-update" data-lf="save" hidden>Update</button>
      <button type="button" class="btn ghost big" id="lf-cancel" data-lf="cancel" hidden>Cancel</button>
    </div>
    <p class="lf-msg" id="lf-msg" role="status"></p>
    <div class="lf-rest"><span class="muted">Rest timer</span>
      <div class="chips">${RESTS.map(([s, t]) => `<button type="button" class="chip" data-lf="rest" data-sec="${s}">${t}</button>`).join("")}</div>
    </div>
  </div>
  <section class="card" aria-labelledby="lf-prog-h">
    <h3 id="lf-prog-h">Progress</h3>
    <div class="seg" id="lf-metrics" role="group" aria-label="Progress metric"></div>
    <div class="fig small" id="lf-fig"><svg id="lf-chart" role="img" aria-label="Progress chart"></svg></div>
    <p class="lf-trend" id="lf-trend"></p>
    <p class="muted" id="lf-best"></p>
    <div id="lf-recs-wrap"><span class="kicker">Rep records</span><ul class="lf-recs" id="lf-recs"></ul></div>
    <p class="muted small" id="lf-e1rm-note">e1RM is an estimate from your best set (Epley, up to 12 reps). Warm-ups and partial reps are not counted.</p>
  </section>
  <div class="row between lf-hist-head">
    <h3>History</h3>
    <label class="muted toggle"><input type="checkbox" id="lf-only"> This exercise only</label>
  </div>
  <div id="lf-hist"></div>
  <button type="button" class="btn ghost wide" id="lf-more" data-lf="more" hidden></button>`;

/** Today's first planned exercise, else the most recent lift, else a sensible default. */
function defaultExercise() {
  const planned = program.slotsFor(store().state, ctx.today()).find((s) => exerciseOrStub(s.ex).kind !== "cardio");
  const recent = [...store().state.lifts].sort(byDate).at(-1);
  return planned?.ex || recent?.ex || "Back squat";
}

async function chooseExercise() {
  const suggest = program.slotsFor(store().state, ctx.today()).map((s) => s.ex);
  const name = await pickExercise({ title: "Choose exercise", current: V.ex, suggest });
  if (name) retarget({ ex: name });
}

const actions = {
  guide: () => openGuide(V.ex),
  fill: () => { V.rows = prefill(); V.dirty = false; drawSets(); },
  add: () => { V.rows.push({ ...(V.rows.at(-1) || blankRow()) }); V.dirty = true; drawSets(); },
  warmups: addWarmups,
  save,
  cancel: cancelEdit,
  more: () => { V.pages++; renderHistory(); },
  warm: (el) => { const i = Number(el.closest("[data-i]").dataset.i); V.rows[i].warmup = !V.rows[i].warmup; V.dirty = true; drawSets(); },
  rm: (el) => { V.rows.splice(Number(el.closest("[data-i]").dataset.i), 1); if (!V.rows.length) V.rows.push(blankRow()); V.dirty = true; drawSets(); },
  rest: (el) => startRest(Number(el.dataset.sec), V.ex),
  edit: (el) => startEdit(el.dataset.id),
  del: (el) => removeLift(el.dataset.id)
};

export default {
  id: "lifts",
  title: "Lifts",
  mount(el, c) {
    ctx = c; root = el;
    el.classList.add("lifts");
    el.innerHTML = SKELETON;
    V.date = ctx.today(); V.ex = defaultExercise();
    V.rows = prefill(); drawSets();
    redrawChart = autoChart($("#lf-fig", el), drawProgressChart);
    on(el, "click", "[data-lf]", (e, b) => actions[b.dataset.lf]?.(b));
    on(el, "click", "#lf-ex", () => chooseExercise());
    on(el, "click", "[data-metric]", (e, b) => { V.metric = b.dataset.metric; renderProgress(); });
    on(el, "input", "[data-f]", (e, input) => {
      const i = Number(input.closest("[data-i]").dataset.i);
      V.rows[i][input.dataset.f] = input.value; V.dirty = true;
    });
    on(el, "change", "#lf-date", (e, input) => {
      const today = ctx.today();
      if (!input.value) { input.value = V.date; return; }
      const date = input.value > today ? today : input.value;
      retarget({ date, auto: date === today });
    });
    on(el, "change", "#lf-only", (e, box) => { V.only = box.checked; V.pages = 1; renderHistory(); });
  },
  show(c, params = {}) {
    if (params.ex || params.date) {
      V.editing = null; V.dirty = false;
      if (params.date) { V.date = params.date > c.today() ? c.today() : params.date; V.auto = V.date === c.today(); }
      if (params.ex) V.ex = params.ex;
      V.rows = prefill(); say(""); drawSets();
    }
  },
  render
};
