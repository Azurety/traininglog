// Review tab: one week at a glance (stats, check-ins, lifts, muscle volume, PRs, notes) plus next week's preview.
import { esc, fmt, shift, mondayOf, int, kgStr, one, plural, DN, parse, byDate } from "../core/util.js";
import { MUSCLES, exerciseOrStub } from "../core/library.js";
import * as program from "../core/program.js";
import * as progression from "../core/progression.js";
import * as stats from "../core/stats.js";
import { $, on } from "./dom.js";

const V = { offset: 0 };
let ctx, root;

const state = () => ctx.store.state;
const weekStart = () => shift(mondayOf(ctx.today()), V.offset * 7);

// ---------- labels ----------
/** "Week 2 of 5 · Build · RIR 2", or null when no block applies. */
function blockLabel(week) {
  if (!week || !week.enabled || week.beforeStart) return null;
  if (week.deload) return `Deload week · RIR ${week.rir}`;
  return `Week ${week.week} of ${week.length} · ${week.label} · RIR ${week.rir}`;
}

const blockBadge = (week) => {
  const label = blockLabel(week);
  return label ? `<span class="badge${week.deload ? " deload" : ""}">${esc(label)}</span>` : "";
};

// ---------- header and summary ----------
function renderHead(start, end) {
  const title = V.offset === 0 ? "This week" : V.offset === -1 ? "Last week" : `Week of ${fmt(start)}`;
  $("#rv-title", root).textContent = title;
  $("#rv-range", root).textContent = `${fmt(start)} – ${fmt(end)}`;
  $("#rv-next", root).disabled = V.offset >= 0;
  $("#rv-now", root).hidden = V.offset >= 0;
}

const stat = (k, value, sub) => `<div class="stat"><span class="k">${esc(k)}</span><b>${value}</b><span class="muted">${esc(sub)}</span></div>`;

function renderSummary(sum) {
  const current = V.offset === 0, h = sum.habits;
  const walk = h.walk, rope = h.rope;
  const all = Object.values(h);
  const cardio = walk ? stat("Cardio", `${walk.done}<span class="den">/${walk.planned}</span>`, `walks · ${int(rope ? rope.total : 0)} skips`)
    : stat("Habits", `${all.reduce((n, x) => n + x.done, 0)}<span class="den">/${all.reduce((n, x) => n + x.planned, 0)}</span>`, "done");
  const l = sum.lifting, sessions = sum.sessions;
  const hasFuture = sum.days.some((d) => d.future);
  const ropeDays = sum.days.filter((d) => !d.future && d.data.rope).length;
  $("#rv-summary", root).innerHTML = `
    ${blockBadge(sum.week) ? `<p class="rv-block">${blockBadge(sum.week)}</p>` : ""}
    <div class="stats">
      ${stat("Days complete", `${sum.doneDays}<span class="den">/${sum.denomDays}</span>`, current ? "so far this week" : `${sum.pct}% of the week`)}
      ${stat("Sessions", `${sessions.done}<span class="den">/${Math.max(sessions.planned, sessions.done)}</span>`, !sessions.planned ? "none planned" : hasFuture ? "planned so far" : "planned")}
      ${cardio}
      ${stat("Lifting", `${l.sessions}`, l.lifts ? `${plural(l.lifts, "lift")} · ${l.tonnage}` : "No lifts logged")}
      ${stat("PRs", sum.prCount ? `${sum.prCount}` : "—", sum.prCount ? "new bests" : "None this week")}
      ${stat("Weight", esc(sum.weight.value), sum.weight.sub)}
    </div>
    <div class="meter" role="progressbar" aria-label="Days complete" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${sum.pct}"><span style="width:${sum.pct}%"></span></div>
    <p class="muted rv-pct">${sum.pct}% of ${current ? "the days so far" : "the week"} complete${ropeDays ? ` · rope on ${plural(ropeDays, "day")}` : ""}</p>`;
}

// ---------- daily check-ins ----------
function renderDays(sum, today) {
  $("#rv-days", root).innerHTML = sum.days.map((d) => {
    const item = (ok, label) => `<span class="${ok ? "ok" : ""}">${d.future ? "·" : ok ? "✓" : "○"} ${esc(label)}</span>`;
    const bits = [];
    if (d.needs.session) bits.push(item(!!d.data.session, "Session"));
    d.habits.forEach((x) => bits.push(item(x.done, x.count ? `${x.label} ${x.count}` : x.label)));
    const badge = d.future ? "·" : d.status === "done" ? "✓" : d.status === "part" ? "•" : "—";
    return `<button type="button" class="rv-day ${d.status}${d.date === today ? " today" : ""}" data-rv-day="${esc(d.date)}" aria-label="${esc(fmt(d.date))}: ${esc(d.template.name)}"${d.future ? " disabled" : ""}>
      <span class="rv-date">${DN[parse(d.date).getDay()]}<b>${parse(d.date).getDate()}</b></span>
      <span class="rv-main"><b>${esc(d.template.name)}</b><span class="rv-mini">${bits.join("")}</span></span>
      <span class="rv-badge ${d.future ? "future" : d.status}">${badge}</span></button>`;
  }).join("");
}

// ---------- lifts and PRs ----------
function setStr(s, kind) {
  const kg = Number(s.kg) || 0;
  if (Number(s.sec) > 0 && !(Number(s.r) > 0)) return kind === "cardio" ? `${kgStr(Math.round(s.sec / 6) / 10)} min` : `${s.sec} s`;
  return `${kind === "bodyweight" ? (kg > 0 ? `BW+${kgStr(kg)}` : "BW") : kind === "band" ? "Band" : kgStr(kg)}×${s.r}`;
}

function renderLifts(sum, start, end) {
  const lifts = state().lifts.filter((l) => l.date >= start && l.date <= end).sort((a, b) => byDate(b, a));
  const prs = new Set(sum.prIds);
  $("#rv-lifts", root).innerHTML = lifts.map((l) => {
    const kind = exerciseOrStub(l.ex).kind, ws = progression.workingSets(l);
    return `<li><span><b>${esc(l.ex)}</b>${prs.has(l.id) ? ' <span class="pr">PR</span>' : ""}<br><span class="muted">${esc(ws.map((s) => setStr(s, kind)).join(" · ") || "Warm-up only")}</span></span><span class="d">${esc(fmt(l.date))}</span></li>`;
  }).join("") || `<li class="muted">No lifts logged this week.</li>`;

  // PRs: the new e1RM for loaded lifts, the best set for bodyweight work.
  const prLifts = lifts.filter((l) => prs.has(l.id));
  const box = $("#rv-prs", root);
  box.hidden = !prLifts.length;
  box.innerHTML = `<h3>PRs this week</h3><ul class="log">${prLifts.map((l) => {
    const st = progression.liftStats(l), loaded = st.e1rm > 0;
    const best = Math.max(0, ...progression.workingSets(l).map((s) => Number(s.r) || 0));
    return `<li><span><b>${esc(l.ex)}</b></span><span class="d"><span class="pr">PR</span> ${esc(loaded ? `e1RM ${kgStr(Math.round(st.e1rm * 10) / 10)} kg` : `${best} reps`)}</span></li>`;
  }).join("")}</ul>`;
}

// ---------- muscle volume ----------
function renderMuscles(sum, start, end) {
  const done = stats.muscleSets(state(), start, end), planned = stats.plannedMuscleSets(state(), sum.week);
  const { min, max } = stats.MUSCLE_GUIDE;
  const keys = Object.keys(MUSCLES).filter((k) => done[k] > 0 || planned[k] > 0).sort((a, b) => planned[b] - planned[a] || done[b] - done[a]);
  const scale = Math.max(max, ...keys.map((k) => Math.max(done[k], planned[k]))), pct = (v) => `${Math.min(100, (v / scale) * 100)}%`;
  const fmtN = (v) => (Number.isInteger(v) ? String(v) : one(v));
  const band = `left:${pct(min)};width:${(Math.min(max, scale) - min) / scale * 100}%`;
  $("#rv-muscles", root).innerHTML = keys.length ? `
    <h3>Muscle volume</h3>
    <div class="card rv-muscles">
      ${keys.map((k) => `<div class="rv-mrow"><span class="rv-mname">${esc(MUSCLES[k])}</span>
        <span class="rv-track" role="img" aria-label="${esc(MUSCLES[k])}: ${fmtN(done[k])} sets done, ${fmtN(planned[k])} planned"><i class="rv-band" style="${band}"></i><i class="rv-done" style="width:${pct(done[k])}"></i>${planned[k] > 0 ? `<i class="rv-plan" style="left:${pct(planned[k])}"></i>` : ""}</span>
        <span class="rv-mnum">${fmtN(done[k])}<span class="muted"> / ${fmtN(planned[k])}</span></span></div>`).join("")}
      <p class="muted small rv-legend">Bar: sets done. Tick: planned. Shaded: ${min}–${max} sets a week is a general guide. Secondary muscles count half.</p>
    </div>` : "";
}

// ---------- deload note and next week ----------
function renderDeload(today) {
  const box = $("#rv-deload", root);
  const sig = V.offset === 0 ? stats.deloadSignals(state(), today) : { suggest: false, reasons: [] };
  box.hidden = !sig.suggest;
  box.innerHTML = sig.suggest ? `<div class="note warn"><b>A deload may help</b><ul class="rv-reasons">${sig.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul><button type="button" class="btn small" data-rv="deload">Deload this week</button></div>` : "";
}

function renderNext(start) {
  const box = $("#rv-nextweek", root);
  box.hidden = V.offset !== 0;
  if (V.offset !== 0) return;
  const next = program.cycleWeek(state().settings.cycle, shift(start, 7)), label = blockLabel(next);
  const days = program.getProgram(state()).days;
  const order = [1, 2, 3, 4, 5, 6, 0].filter((i) => days[i].type !== "rest");
  box.innerHTML = `<h3>Next week</h3>
    <div class="card rv-next${next.deload ? " deload" : ""}">
      ${label ? `<p class="rv-block">${blockBadge(next)}</p>` : ""}
      ${next.deload ? `<p>Next week is a deload: fewer sets and lighter loads so you come back fresher.</p>` : ""}
      <ul class="rv-plan-list">${order.map((i) => `<li><span class="rv-pd">${DN[i]}</span><span>${esc(days[i].name)}${days[i].exercises.length ? `<span class="muted"> · ${plural(days[i].exercises.length, "exercise")}</span>` : ""}</span></li>`).join("")}</ul>
      <button type="button" class="btn ghost small" data-rv="plan">Edit plan</button>
    </div>`;
}

// ---------- notes ----------
function renderNote(force) {
  const ta = $("#rv-note", root), start = weekStart();
  if (document.activeElement === ta && !force) return;
  const val = state().notes[start] || "";
  if (ta.value !== val) ta.value = val;
}

function render() {
  if (!root) return;
  const today = ctx.today(), start = weekStart(), end = shift(start, 6);
  const sum = stats.weekSummary(state(), start, today);
  renderHead(start, end); renderSummary(sum); renderDays(sum, today);
  renderLifts(sum, start, end); renderMuscles(sum, start, end);
  renderDeload(today); renderNext(start); renderNote(false);
}

function setOffset(n) {
  V.offset = Math.min(0, n);
  render();
  renderNote(true);
}

const SKELETON = `
  <div class="rv-nav">
    <button type="button" class="btn ghost rv-arrow" id="rv-prev" aria-label="Previous week">‹</button>
    <div class="rv-nav-t">
      <h2 id="rv-title">This week</h2>
      <span class="muted" id="rv-range"></span>
      <button type="button" class="link" id="rv-now" hidden>Jump to this week</button>
    </div>
    <button type="button" class="btn ghost rv-arrow" id="rv-next" aria-label="Next week">›</button>
  </div>
  <div id="rv-summary"></div>
  <div id="rv-deload" hidden></div>
  <h3>Daily check-ins</h3>
  <div class="rv-days" id="rv-days"></div>
  <h3>Lifts</h3>
  <ul class="log" id="rv-lifts"></ul>
  <div id="rv-prs" hidden></div>
  <div id="rv-muscles"></div>
  <div id="rv-nextweek" hidden></div>
  <h3>Notes</h3>
  <p class="muted">A line or two for future you. Saved on this device with the rest of your data.</p>
  <textarea id="rv-note" rows="5" aria-label="Weekly notes" placeholder="What went well? What will you repeat or change next week?"></textarea>`;

export default {
  id: "review",
  title: "Review",
  mount(el, c) {
    ctx = c; root = el;
    el.innerHTML = SKELETON;
    $("#rv-prev", el).addEventListener("click", () => setOffset(V.offset - 1));
    $("#rv-next", el).addEventListener("click", () => setOffset(V.offset + 1));
    $("#rv-now", el).addEventListener("click", () => setOffset(0));
    on(el, "click", "[data-rv-day]", (e, b) => ctx.go("today", { date: b.dataset.rvDay }));
    on(el, "click", "[data-rv]", (e, b) => {
      if (b.dataset.rv === "plan") ctx.go("plan");
      if (b.dataset.rv === "deload") ctx.store.update((s) => { s.settings.cycle = program.deloadNow(s.settings.cycle, ctx.today()); });
    });
    $("#rv-note", el).addEventListener("input", (e) => {
      const start = weekStart(), text = e.target.value;
      ctx.store.update((s) => { if (text.trim()) s.notes[start] = text; else delete s.notes[start]; });
    });
  },
  show() { renderNote(true); },
  render
};
