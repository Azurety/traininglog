// Body tab: log weigh-ins and measurements, chart a metric, show the weight trend.
import { esc, fmt, isNum, one, signed, daysBetween, parse, byDate } from "../core/util.js";
import * as stats from "../core/stats.js";
import { $, on, toast } from "./dom.js";
import { lineChart, autoChart } from "./chart.js";

const V = { date: "", auto: true, editing: false, metric: "kg", all: false, chart: null, msg: "" };
let ctx, root, redrawChart;

// Field id suffix, label, unit shown in the log, sane input range.
const FIELDS = [
  { key: "kg", label: "Weight (kg)", step: "0.1", min: 20, max: 400 },
  { key: "waist", label: "Waist (cm)", step: "0.5", min: 20, max: 250 },
  { key: "fat", label: "Body fat (%)", step: "0.1", min: 1, max: 80 },
  { key: "muscle", label: "Muscle mass (kg)", step: "0.1", min: 5, max: 200 },
  { key: "visceral", label: "Visceral fat", step: "0.5", min: 0, max: 60 }
];
const METRICS = { kg: "Weight (kg)", waist: "Waist (cm)", fat: "Body fat (%)", muscle: "Muscle mass (kg)", visceral: "Visceral fat" };
const PAGE = 30;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const state = () => ctx.store.state;
const input = (k) => $(`#bd-${k}`, root);

// ---------- form ----------
/** Put the stored entry for the chosen date (or blanks) into the inputs. */
function fillForm() {
  const e = state().body.find((b) => b.date === V.date);
  FIELDS.forEach((f) => { input(f.key).value = e && e[f.key] != null ? e[f.key] : ""; });
  $("#bd-date", root).value = V.date;
  $("#bd-save", root).textContent = e ? "Update entry" : "Save";
}

function say(msg, isError = false) {
  V.msg = msg;
  const el = $("#bd-msg", root);
  el.textContent = msg;
  el.classList.toggle("err", isError);
}

/** Read and validate the inputs: returns an entry or an error string. */
function readForm() {
  if (!V.date || V.date > ctx.today()) return "Pick a date that is today or earlier.";
  const entry = { date: V.date };
  for (const f of FIELDS) {
    const raw = input(f.key).value.trim();
    if (raw === "") { entry[f.key] = null; continue; }
    const v = Number(raw);
    if (!isNum(raw) || v < f.min || v > f.max) return `${f.label.replace(/ \(.*\)/, "")} should be between ${f.min} and ${f.max}.`;
    entry[f.key] = v;
  }
  if (FIELDS.every((f) => entry[f.key] == null)) return "Enter at least one measurement.";
  return entry;
}

function save() {
  const entry = readForm();
  if (typeof entry === "string") return say(entry, true);
  ctx.store.update((s) => { s.body = s.body.filter((b) => b.date !== entry.date).concat(entry); });
  // After editing an old entry from the log, go back to today's entry.
  if (V.editing) { V.editing = false; V.date = ctx.today(); V.auto = true; }
  fillForm();
  say(`Saved ${fmt(entry.date)}`);
}

function removeEntry(date) {
  let removed = null;
  ctx.store.update((s) => { removed = s.body.find((b) => b.date === date) || null; s.body = s.body.filter((b) => b.date !== date); });
  if (!removed) return;
  if (date === V.date) fillForm();
  toast(`Deleted ${fmt(date)}`, { action: "Undo", onAction: () => { ctx.store.update((s) => { s.body = s.body.filter((b) => b.date !== date).concat(removed); }); if (date === V.date) fillForm(); } });
}

// ---------- chart ----------
function drawBodyChart() {
  const c = V.chart;
  if (c) lineChart($("#bd-chart", root), c.series, c.opts);
}

function renderChart() {
  const st = state(), pts = stats.bodySeries(st, V.metric), label = METRICS[V.metric];
  const series = [{ points: pts, style: "main", label }];
  const isWeight = V.metric === "kg";
  if (isWeight && pts.length >= 2) series.push({ points: stats.movingAverage(pts, 7), style: "dashed", label: "7-day average" });
  const goal = st.settings.goalKg;
  V.chart = { series, opts: { format: (v) => one(v), empty: "The trend appears after two entries", label, aria: `${label} trend`, ref: isWeight && isNum(goal) ? { value: Number(goal), label: `Goal ${one(goal)}` } : null } };
  $("#bd-legend", root).hidden = !(isWeight && pts.length >= 2);
  if (redrawChart) redrawChart();
}

// ---------- trend ----------
const weeksText = (n) => (n === 1 ? "1 week" : `${n} weeks`);
const minus = (v) => (v < 0 ? "−" : "+");

function partOfMonth(dateStr) {
  const d = parse(dateStr), day = d.getDate();
  return `${day <= 10 ? "early" : day <= 20 ? "mid" : "late"} ${MONTHS[d.getMonth()]}`;
}

function renderTrend() {
  const st = state(), today = ctx.today(), t = stats.weightTrend(st, today), box = $("#bd-trend", root);
  box.hidden = !t;
  if (!t) return;
  const weeks = Math.max(1, Math.round(daysBetween(t.from, t.to) / 7));
  const steady = Math.abs(t.perWeek) < 0.05;
  const rate = steady ? `Weight is steady over the last ${weeksText(weeks)}.` : `${minus(t.perWeek)}${one(Math.abs(t.perWeek))} kg per week (${one(Math.abs(t.pctPerWeek))}% of body weight) over the last ${weeksText(weeks)}`;
  const lines = [`<p class="bd-rate"><b>${esc(rate)}</b></p>`];

  const goal = st.settings.goalKg, eta = stats.goalEta(st, today);
  if (isNum(goal) && eta) {
    lines.push(`<p>${eta.weeks === 0 ? `You are at your goal of ${esc(one(goal))} kg.` : `About ${esc(weeksText(Math.max(1, Math.round(eta.weeks))))} to ${esc(one(goal))} kg (${esc(partOfMonth(eta.date))})`}</p>`);
  } else if (isNum(goal)) lines.push(`<p class="muted">At the current trend you are not moving towards ${esc(one(goal))} kg yet.</p>`);

  const all = stats.bodySeries(st, "kg"), first = all[0], last = all.at(-1);
  if (all.length >= 2) {
    const d = last.value - first.value;
    lines.push(`<p class="muted">${Math.abs(d) < 0.05 ? "No change" : `${d < 0 ? "Down" : "Up"} ${esc(one(Math.abs(d)))} kg`} since your first entry (${esc(fmt(first.date))}).</p>`);
  }
  lines.push(`<p class="muted small">Losing 0.5–1% of body weight a week is a common, sustainable target.</p>`);
  if (!isNum(goal)) lines.push(`<button type="button" class="link" data-bd="goal">Set a goal weight</button>`);
  box.innerHTML = `<span class="kicker">Trend</span>${lines.join("")}`;
}

// ---------- log ----------
function renderLog() {
  const rows = [...state().body].sort((a, b) => byDate(b, a));
  const shown = V.all ? rows : rows.slice(0, PAGE);
  $("#bd-log", root).innerHTML = shown.map((x) => {
    const bits = [isNum(x.fat) ? `fat ${esc(x.fat)}%` : "", isNum(x.muscle) ? `muscle ${esc(x.muscle)} kg` : "", isNum(x.visceral) ? `visceral ${esc(x.visceral)}` : "", isNum(x.waist) ? `waist ${esc(x.waist)} cm` : ""].filter(Boolean).join(" · ");
    return `<li><button type="button" class="bd-entry" data-bd="edit" data-date="${esc(x.date)}" aria-label="Edit entry for ${esc(fmt(x.date))}">${isNum(x.kg) ? `<b>${esc(x.kg)} kg</b>` : `<b class="muted">No weight</b>`}<span class="muted">${bits || "No other measurements"}</span></button>
      <span class="d">${esc(fmt(x.date))}<button type="button" class="del" data-bd="del" data-date="${esc(x.date)}" aria-label="Delete entry for ${esc(fmt(x.date))}">×</button></span></li>`;
  }).join("") || `<li class="muted">No entries yet. Log your first weigh-in above.</li>`;
  const more = $("#bd-all", root);
  more.hidden = rows.length <= PAGE;
  more.textContent = V.all ? "Show latest 30" : `Show all (${rows.length})`;
}

function render() {
  if (!root) return;
  const today = ctx.today();
  if (V.auto && V.date !== today) { V.date = today; if (!document.activeElement?.closest?.("#p-body input")) fillForm(); }
  $("#bd-date", root).max = today;
  renderChart(); renderTrend(); renderLog();
}

const SKELETON = `
  <h2>Body stats</h2>
  <p class="muted">Weigh in weekly, same morning, before eating. Waist every two weeks.</p>
  <div class="card">
    <div class="field bd-date"><label for="bd-date">Date</label><input type="date" id="bd-date"></div>
    <div class="grid">${FIELDS.map((f) => `<div class="field"><label for="bd-${f.key}">${f.label}</label><input type="number" inputmode="decimal" min="0" step="${f.step}" id="bd-${f.key}"></div>`).join("")}</div>
    <button type="button" class="btn wide" id="bd-save" data-bd="save">Save</button>
    <p class="muted bd-msg" id="bd-msg" role="status"></p>
  </div>
  <div class="card">
    <div class="row between">
      <label class="muted" for="bd-metric">Chart</label>
      <select id="bd-metric">${Object.entries(METRICS).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
    </div>
    <div class="fig" id="bd-fig"><svg id="bd-chart" role="img" aria-label="Body stat trend"></svg></div>
    <p class="muted small" id="bd-legend">Solid line: each weigh-in. Dashed line: 7-day average.</p>
  </div>
  <div class="card bd-trend" id="bd-trend" hidden></div>
  <h3>Log</h3>
  <ul class="log" id="bd-log"></ul>
  <button type="button" class="btn ghost wide" id="bd-all" data-bd="all" hidden></button>`;

const actions = {
  save,
  goal: () => ctx.go("settings"),
  all: () => { V.all = !V.all; renderLog(); },
  edit: (el) => { V.date = el.dataset.date; V.auto = V.date === ctx.today(); V.editing = !V.auto; fillForm(); say(""); $("#bd-date", root).scrollIntoView({ block: "center", behavior: "smooth" }); },
  del: (el) => removeEntry(el.dataset.date)
};

export default {
  id: "body",
  title: "Body",
  mount(el, c) {
    ctx = c; root = el;
    el.innerHTML = SKELETON;
    V.date = ctx.today();
    fillForm();
    redrawChart = autoChart($("#bd-fig", el), drawBodyChart);
    on(el, "click", "[data-bd]", (e, b) => actions[b.dataset.bd]?.(b));
    on(el, "change", "#bd-metric", (e, sel) => { V.metric = sel.value; renderChart(); });
    on(el, "change", "#bd-date", (e, inp) => {
      if (!inp.value) { inp.value = V.date; return; }
      V.date = inp.value > ctx.today() ? ctx.today() : inp.value; V.editing = false;
      V.auto = V.date === ctx.today();
      fillForm(); say("");
    });
  },
  render
};
