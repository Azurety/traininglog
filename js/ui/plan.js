// Plan tab: training block, weekly template editor, templates, planned volume,
// exercise library and daily habits. Every edit is saved immediately.
import { esc, clone, fmt, fmtShort, DN, DAY_NAMES, uid, plural, rangeStr } from "../core/util.js";
import * as program from "../core/program.js";
import { MUSCLES } from "../core/library.js";
import { plannedMuscleSets, MUSCLE_GUIDE } from "../core/stats.js";
import { TEMPLATES } from "../../data/templates.js";
import { $, on, toast, confirmAsk, openDialog } from "./dom.js";
import { openGuide } from "./guide.js";
import { pickExercise } from "./picker.js";

const ORDER = [1, 2, 3, 4, 5, 6, 0];            // Monday first; data index 0 is Sunday
const REST_CHOICES = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
const TYPE_LABELS = program.DAY_TYPES;

let ctx = null, root = null;
const expanded = new Set();                      // day indexes whose editor is open
const openRotate = new Set();                    // "day-slot" keys with the rotate list open
const last = {};                                 // last HTML per section, to skip no-op renders

const state = () => ctx.store.state;
const num = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

// ---------- editing ----------
/** Change the plan. The first edit copies the normalized default into state.program. */
// Only the latest change can be undone: an older Undo would restore a stale snapshot
// and silently throw away the edits made after it.
let closeUndo = () => {};
function offerUndo(msg, restore) {
  closeUndo();
  closeUndo = msg ? toast(msg, { action: "Undo", onAction: restore }) : () => {};
}
function editProgram(fn, undoMsg) {
  const prev = clone(state().program);
  ctx.store.update((s) => { const p = clone(program.getProgram(s)); fn(p); s.program = p; });
  offerUndo(undoMsg, () => ctx.store.update((s) => { s.program = prev; }));
}
const editSlot = (d, i, fn, undoMsg) => editProgram((p) => { const s = p.days[d].exercises[i]; if (s) fn(s, p.days[d]); }, undoMsg);
const editCycle = (fn) => { closeUndo(); ctx.store.update((s) => { s.settings.cycle = fn(s.settings.cycle); }); };

// ---------- training block ----------
function deloadText(c) {
  const sets = c.setsPct === 50 ? "half the sets" : `${c.setsPct}% of the sets`;
  const load = `${c.loadPct}% of your working weights`;
  const body = c.style === "volume" ? `${sets}, same weights` : c.style === "intensity" ? `same sets, ${load}` : `${sets}, ${load}`;
  return `Deload: ${body}, stop ${c.deloadRir} reps short. Home days and walks stay the same.`;
}

function tileHtml(w) {
  const cls = `plan-week${w.current ? " current" : ""}${w.deload ? " deload" : ""}`;
  return `<li class="${cls}"${w.current ? ' aria-current="true"' : ""}>
    <b>W${w.week}</b><span>${esc(w.label)}</span><span class="muted">RIR ${w.rir}</span><span class="muted">${esc(fmtShort(w.weekStart))}</span>
  </li>`;
}

function blockHtml() {
  const cycle = state().settings.cycle;
  if (!cycle.enabled) {
    return `<section class="card plan-block"><span class="kicker">Training block</span>
      <p class="note deload"><b>Blocks are off.</b>Every week uses the same effort and no deload weeks are planned. Turn blocks on to ramp effort over a few weeks and then ease off.</p>
      <div class="row tight"><button type="button" class="btn" data-act="block-on">Turn on</button><button type="button" class="link" data-act="go-settings">Block settings</button></div></section>`;
  }
  const today = ctx.today(), week = program.cycleWeek(cycle, today), weeks = program.blockWeeks(cycle, today);
  const title = week.week ? `Week ${week.week} of ${week.length} · ${week.label}` : "Your block hasn't started yet";
  const next = week.deload ? "This week is a deload." : week.nextDeload ? `Next deload: week of ${fmt(week.nextDeload)}.` : "";
  const override = !!(cycle.overrides || {})[week.weekStart];
  const nearDeload = week.deload || week.weeksToDeload === 1;
  return `<section class="card plan-block">
    <span class="kicker">Training block</span>
    <h3>${esc(title)}</h3>
    <ol class="plan-weeks" aria-label="Weeks in this block">${weeks.map(tileHtml).join("")}</ol>
    <p class="muted">${esc(next)} ${esc(deloadText(cycle))}</p>
    <div class="row">
      ${week.deload ? "" : '<button type="button" class="btn small ghost" data-act="deload-now">Deload this week</button>'}
      ${nearDeload ? '<button type="button" class="btn small ghost" data-act="postpone">Push deload back a week</button>' : ""}
      <button type="button" class="btn small ghost" data-act="new-block">Start a new block</button>
      ${override ? '<button type="button" class="btn small outline" data-act="undo-override">Undo</button>' : ""}
    </div>
    <button type="button" class="link" data-act="go-settings">Block settings ›</button>
  </section>`;
}

function blockAction(act) {
  const cycle = state().settings.cycle, today = ctx.today(), prev = clone(cycle);
  const undo = (msg) => offerUndo(msg, () => editCycle(() => prev));
  if (act === "block-on") editCycle((c) => ({ ...c, enabled: true }));
  else if (act === "deload-now") { editCycle((c) => program.deloadNow(c, today)); undo("This week is now a deload."); }
  else if (act === "postpone") { editCycle((c) => program.postponeDeload(c, today)); undo("Deload pushed back a week."); }
  else if (act === "undo-override") editCycle((c) => program.clearOverride(c, today));
  else if (act === "new-block") {
    confirmAsk("A new block starts this Monday at week 1. Past weeks keep their labels.", { title: "Start a new block?", ok: "Start new block" })
      .then((yes) => { if (yes) { editCycle((c) => program.startBlock(c, today)); undo("New block started."); } });
  }
}

// ---------- weekly template ----------
const daySets = (day) => day.exercises.reduce((n, s) => n + s.sets, 0);

function daySummary(day) {
  if (!day.exercises.length) return day.type === "cardio" && day.target ? `Cardio · ${day.target} min` : day.type === "rest" ? "Rest" : "No exercises";
  return `${plural(day.exercises.length, "exercise")} · ${plural(daySets(day), "set")}`;
}

const attrs = (d, i) => `data-d="${d}"${i == null ? "" : ` data-i="${i}"`}`;

function amountHtml(d, i, slot) {
  const timed = !!slot.sec && !slot.reps, a = (timed ? slot.sec : slot.reps) || [];
  return `<div class="plan-amount" ${attrs(d, i)}>
    <div class="seg" role="group" aria-label="Reps or time">
      <button type="button" data-act="mode" data-v="reps" aria-pressed="${!timed}" ${attrs(d, i)}>Reps</button>
      <button type="button" data-act="mode" data-v="sec" aria-pressed="${timed}" ${attrs(d, i)}>Time</button>
    </div>
    <input type="number" inputmode="numeric" min="1" data-f="lo" ${attrs(d, i)} value="${a[0] ?? ""}" aria-label="${timed ? "Seconds, low" : "Reps, low"}">
    <span aria-hidden="true">–</span>
    <input type="number" inputmode="numeric" min="1" data-f="hi" ${attrs(d, i)} value="${a[1] ?? ""}" aria-label="${timed ? "Seconds, high" : "Reps, high"}">
    <span class="muted">${timed ? "sec" : "reps"}</span>
  </div>`;
}

function restOptions(v) {
  const list = v && !REST_CHOICES.includes(v) ? [...REST_CHOICES, v].sort((a, b) => a - b) : REST_CHOICES;
  return `<option value=""${v ? "" : " selected"}>Default</option>` + list.map((s) => `<option value="${s}"${s === v ? " selected" : ""}>${s} s</option>`).join("");
}

function chipList(d, i, list, delAct, addAct, addLabel, label) {
  return `<div class="plan-chips">${list.map((n, k) => `<span class="plan-chip">${esc(n)}<button type="button" data-act="${delAct}" data-k="${k}" ${attrs(d, i)} aria-label="Remove ${label} ${esc(n)}">×</button></span>`).join("")}
    <button type="button" class="chip" data-act="${addAct}" ${attrs(d, i)}>${addLabel}</button></div>`;
}

function exerciseHtml(d, i, slot, day, count) {
  const follows = slot.cycle ?? day.type === "gym";
  const key = `${d}-${i}`;
  return `<li class="plan-ex">
    <div class="plan-ex-top">
      <button type="button" class="plan-ex-name" data-act="guide" ${attrs(d, i)}>${esc(slot.ex)}</button>
      <button type="button" class="icon-btn" data-act="up" ${attrs(d, i)} aria-label="Move ${esc(slot.ex)} up"${i === 0 ? " disabled" : ""}>▲</button>
      <button type="button" class="icon-btn" data-act="down" ${attrs(d, i)} aria-label="Move ${esc(slot.ex)} down"${i === count - 1 ? " disabled" : ""}>▼</button>
      <button type="button" class="icon-btn" data-act="swap" ${attrs(d, i)} aria-label="Swap ${esc(slot.ex)}">⇄</button>
      <button type="button" class="icon-btn" data-act="remove" ${attrs(d, i)} aria-label="Remove ${esc(slot.ex)}">×</button>
    </div>
    <div class="plan-ex-row">
      <div class="stepper" role="group" aria-label="Sets">
        <button type="button" data-act="sets-dec" ${attrs(d, i)} aria-label="Fewer sets">−</button>
        <input type="number" inputmode="numeric" min="1" max="30" data-f="sets" ${attrs(d, i)} value="${slot.sets}" aria-label="Sets for ${esc(slot.ex)}">
        <button type="button" data-act="sets-inc" ${attrs(d, i)} aria-label="More sets">+</button>
      </div>
      <span class="muted">sets ×</span>
      ${amountHtml(d, i, slot)}
    </div>
    <div class="plan-ex-row">
      <label class="toggle"><input type="checkbox" data-f="perSide" ${attrs(d, i)}${slot.perSide ? " checked" : ""}> Each side</label>
      <label class="toggle"><input type="checkbox" data-f="cycle" ${attrs(d, i)}${follows ? " checked" : ""}> Follows block</label>
      <label class="plan-rest">Rest <select data-f="rest" ${attrs(d, i)} aria-label="Rest for ${esc(slot.ex)}">${restOptions(slot.rest)}</select></label>
    </div>
    <input type="text" data-f="slotNote" ${attrs(d, i)} value="${esc(slot.note)}" placeholder="Note, e.g. slow, pause at top" aria-label="Note for ${esc(slot.ex)}" maxlength="80">
    <div class="plan-sub"><span class="muted">Alternates</span>${chipList(d, i, slot.alts, "alt-del", "alt-add", "+ alt", "alternate")}</div>
    <details class="plan-rot" data-key="${key}"${openRotate.has(key) ? " open" : ""}>
      <summary>Rotate variations each block${slot.rotate.length ? ` (${slot.rotate.length})` : ""}</summary>
      <p class="muted">Block 1 uses the first, block 2 the second, and so on. The exercise above is replaced.</p>
      ${chipList(d, i, slot.rotate, "rot-del", "rot-add", "+ variation", "variation")}
    </details>
  </li>`;
}

function editorHtml(d, day) {
  const types = Object.entries(TYPE_LABELS).map(([k, v]) => `<button type="button" data-act="type" data-v="${k}" ${attrs(d)} aria-pressed="${day.type === k}">${v}</button>`).join("");
  return `<div class="plan-editor">
    <div class="field"><label for="pd-name-${d}">Name</label><input id="pd-name-${d}" data-f="dayName" ${attrs(d)} value="${esc(day.name)}" maxlength="60"></div>
    <div class="field"><span class="label" id="pd-type-${d}">Type</span><div class="seg" role="group" aria-labelledby="pd-type-${d}">${types}</div></div>
    <div class="field"><label for="pd-note-${d}">Note</label><input id="pd-note-${d}" data-f="dayNote" ${attrs(d)} value="${esc(day.note)}" maxlength="120"></div>
    <div class="field"><label for="pd-warm-${d}">Warm-up</label><input id="pd-warm-${d}" data-f="dayWarmup" ${attrs(d)} value="${esc(day.warmup)}" maxlength="120" placeholder="e.g. 10 min treadmill"></div>
    ${day.type === "cardio" ? `<div class="field"><label for="pd-target-${d}">Target minutes</label><input id="pd-target-${d}" type="number" inputmode="numeric" min="0" data-f="dayTarget" ${attrs(d)} value="${day.target ?? ""}"></div>` : ""}
    ${day.exercises.length ? `<ul class="plan-exlist">${day.exercises.map((s, i) => exerciseHtml(d, i, s, day, day.exercises.length)).join("")}</ul>` : '<p class="empty">No exercises on this day.</p>'}
    <div class="row">
      <button type="button" class="btn small" data-act="add-ex" ${attrs(d)}>Add exercise</button>
      <button type="button" class="btn small ghost" data-act="copy" ${attrs(d)}>Copy to…</button>
      <button type="button" class="btn small danger" data-act="clear" ${attrs(d)}>Clear day</button>
    </div>
  </div>`;
}

function dayHtml(d, day) {
  const open = expanded.has(d);
  return `<article class="card plan-day${open ? " open" : ""}">
    <button type="button" class="plan-day-head" data-act="toggle-day" ${attrs(d)} aria-expanded="${open}">
      <span class="plan-wd">${DN[d]}</span>
      <span class="plan-dn"><b>${esc(day.name)}</b><span class="muted">${esc(daySummary(day))}</span></span>
      <span class="badge ${day.type === "gym" ? "acc" : day.type === "cardio" ? "ok" : ""}">${TYPE_LABELS[day.type]}</span>
      <span class="plan-chev" aria-hidden="true">›</span>
    </button>
    ${open ? editorHtml(d, day) : ""}
  </article>`;
}

function weekHtml() {
  const p = program.getProgram(state());
  return `<section aria-label="Weekly template">
    <div class="row between"><h3 class="plan-h">Weekly plan</h3>
      ${state().program ? '<span class="muted">Customised · <button type="button" class="link" data-act="reset">Reset to default</button></span>' : '<span class="muted">Default plan</span>'}
    </div>
    ${ORDER.map((d) => dayHtml(d, p.days[d])).join("")}
    <div class="row"><button type="button" class="btn ghost" data-act="templates">Load a template</button></div>
  </section>`;
}

// ---------- templates ----------
function templatePreview(tpl) {
  const p = program.getProgram({ program: tpl.program });
  return `<ul class="plan-preview">${ORDER.map((d) => `<li><b>${DN[d]}</b> ${esc(p.days[d].name)} <span class="muted">${esc(daySummary(p.days[d]))}</span></li>`).join("")}</ul>`;
}

function openTemplates() {
  const body = TEMPLATES.map((t) => `<article class="card plan-tpl"><h3>${esc(t.name)}</h3><p class="muted">${esc(t.description)}</p>${templatePreview(t)}
    <button type="button" class="btn small" data-tpl="${esc(t.id)}">Use this plan</button></article>`).join("");
  const dlg = openDialog({ title: "Load a template", sub: "Replaces your weekly days and exercises. Habits stay. You can undo it.", body });
  on(dlg.body, "click", "[data-tpl]", async (e, el) => {
    const tpl = TEMPLATES.find((t) => t.id === el.dataset.tpl);
    dlg.close();
    if (!tpl || !(await confirmAsk(`Replace your weekly plan with "${tpl.name}"? Your habits and logged workouts are kept.`, { title: "Load this template?", ok: "Load template" }))) return;
    const prev = clone(state().program);
    // The template brings its days; your habits (walk, rope, …) stay as they are.
    ctx.store.update((s) => { s.program = { ...clone(tpl.program), habits: clone(program.getProgram(s).habits) }; });
    offerUndo(`Loaded "${tpl.name}".`, () => ctx.store.update((s) => { s.program = prev; }));
  });
}

function openCopy(d) {
  const btns = ORDER.filter((x) => x !== d).map((x) => `<button type="button" class="chip" data-to="${x}">${DAY_NAMES[x]}</button>`).join("");
  const dlg = openDialog({ title: "Copy to…", sub: `Copy ${DAY_NAMES[d]}'s plan to another day.`, body: `<div class="plan-copy">${btns}</div>` });
  on(dlg.body, "click", "[data-to]", async (e, el) => {
    const to = Number(el.dataset.to);
    dlg.close();
    if (!(await confirmAsk(`Replace ${DAY_NAMES[to]}'s plan with ${DAY_NAMES[d]}'s?`, { title: "Copy day?", ok: "Copy" }))) return;
    editProgram((p) => { p.days[to] = clone(p.days[d]); }, `Copied to ${DAY_NAMES[to]}.`);
  });
}

// ---------- planned volume ----------
function volumeHtml() {
  const sets = plannedMuscleSets(state());
  const rows = Object.keys(MUSCLES).map((k) => [k, sets[k]]).sort((a, b) => b[1] - a[1]);
  const trained = rows.filter(([, v]) => v > 0), untrained = rows.filter(([, v]) => !(v > 0));
  const scale = Math.max(MUSCLE_GUIDE.max + 4, ...trained.map(([, v]) => v));
  const pct = (v) => `${Math.min(100, (v / scale) * 100).toFixed(1)}%`;
  const bar = ([k, v]) => `<li class="plan-vol-row"><span class="plan-vol-name">${esc(MUSCLES[k])}</span>
    <span class="plan-track" role="img" aria-label="${esc(MUSCLES[k])}: ${v} sets a week"><i class="plan-range" style="left:${pct(MUSCLE_GUIDE.min)};width:${(((MUSCLE_GUIDE.max - MUSCLE_GUIDE.min) / scale) * 100).toFixed(1)}%"></i><i class="plan-fill" style="width:${pct(v)}"></i><i class="plan-tick" style="left:${pct(MUSCLE_GUIDE.target)}"></i></span>
    <b class="plan-vol-n num-tab">${Number.isInteger(v) ? v : v.toFixed(1)}</b></li>`;
  return `<section class="card plan-volume"><span class="kicker">Planned weekly volume</span>
    <p class="muted">Working sets per week. Main muscle = 1, helper = ½. ${MUSCLE_GUIDE.target}–${MUSCLE_GUIDE.max} is a common range for growth; ${MUSCLE_GUIDE.min}+ maintains.</p>
    <ul class="plan-vol">${trained.map(bar).join("")}</ul>
    ${untrained.length ? `<div class="plan-chips"><span class="muted">Not trained:</span>${untrained.map(([k]) => `<span class="plan-chip">${esc(MUSCLES[k])}</span>`).join("")}</div>` : ""}
  </section>`;
}

// ---------- library ----------
function libraryHtml() {
  const custom = state().custom;
  return `<section class="card"><span class="kicker">Exercise library</span>
    <div class="row"><button type="button" class="btn small ghost" data-act="browse">Browse exercises</button></div>
    ${custom.length ? `<h4 class="plan-h4">Your exercises</h4><ul class="log">${custom.map((e, k) => `<li><span><b>${esc(e.name)}</b> <span class="muted">${esc(e.pattern || "")}</span></span><button type="button" class="del" data-act="del-custom" data-k="${k}" aria-label="Delete ${esc(e.name)}">×</button></li>`).join("")}</ul>` : '<p class="muted">Exercises you create in the picker appear here.</p>'}
  </section>`;
}

// ---------- habits ----------
function habitHtml(h) {
  const id = esc(h.id);
  return `<li class="card plan-habit">
    <div class="grid">
      <div class="field"><label for="ph-l-${id}">Habit</label><input id="ph-l-${id}" data-h="${id}" data-f="hLabel" value="${esc(h.label)}" maxlength="40"></div>
      <div class="field"><label for="ph-d-${id}">Detail</label><input id="ph-d-${id}" data-h="${id}" data-f="hDetail" value="${esc(h.detail)}" maxlength="80"></div>
    </div>
    <div class="grid">
      <div class="field"><label for="ph-t-${id}">Target</label><input id="ph-t-${id}" type="number" inputmode="decimal" min="0" data-h="${id}" data-f="hTarget" value="${h.target ?? ""}"></div>
      <div class="field"><label for="ph-u-${id}">Unit</label><input id="ph-u-${id}" data-h="${id}" data-f="hUnit" value="${esc(h.unit)}" maxlength="12" placeholder="min, skips…"></div>
    </div>
    <div class="plan-days" role="group" aria-label="Days for ${esc(h.label)}">${ORDER.map((d) => `<button type="button" class="chip" data-act="habit-day" data-h="${id}" data-v="${d}" aria-pressed="${h.days.includes(d)}" aria-label="${DAY_NAMES[d]}">${DN[d][0]}</button>`).join("")}</div>
    <button type="button" class="link" data-act="del-habit" data-h="${id}">Remove habit</button>
  </li>`;
}

function habitsHtml() {
  const habits = program.getProgram(state()).habits;
  return `<section aria-label="Daily habits"><h3 class="plan-h">Daily habits</h3>
    <p class="muted">Checked off on the Today tab on the days you pick.</p>
    <ul class="plan-habits">${habits.map(habitHtml).join("")}</ul>
    <button type="button" class="btn small ghost" data-act="add-habit">Add habit</button></section>`;
}

// ---------- rendering ----------
const SECTIONS = [["block", blockHtml], ["week", weekHtml], ["volume", volumeHtml], ["library", libraryHtml], ["habits", habitsHtml]];
let pointerDown = false;                         // a press is in progress: don't swap the buttons under the finger
let deferNext = false;                           // a field just lost focus: let focus settle before re-rendering
const typing = (el) => !!document.activeElement && el.contains(document.activeElement) && document.activeElement.matches("input:not([type=checkbox]), textarea, select");

/** Re-render each section unless its HTML is unchanged or the user is typing in it. */
function renderSections() {
  SECTIONS.forEach(([id, build]) => {
    const el = $(`#plan-${id}`, root);
    if (!el || typing(el) || pointerDown) return;
    const html = build();
    if (html === last[id]) return;
    last[id] = html;
    el.innerHTML = html;
  });
}

function render() {
  if (deferNext) { deferNext = false; setTimeout(renderSections, 0); return; }
  renderSections();
}

// ---------- events ----------
const at = (el) => ({ d: Number(el.dataset.d), i: Number(el.dataset.i), k: Number(el.dataset.k), v: el.dataset.v });
const daySlot = (d, i) => program.getProgram(state()).days[d].exercises[i];

function moveSlot(d, i, by) {
  editProgram((p) => { const a = p.days[d].exercises, j = i + by; if (j >= 0 && j < a.length) [a[i], a[j]] = [a[j], a[i]]; });
}

async function addExercise(d) {
  const name = await pickExercise({ title: "Add exercise" });
  if (!name) return;
  editProgram((p) => { p.days[d].exercises.push(program.defaultSlot(name)); });
}

async function pickInto(d, i, field, title) {
  const slot = daySlot(d, i);
  const name = await pickExercise({ title, current: slot.ex });
  if (!name) return;
  editSlot(d, i, (s) => {
    if (field === "ex") s.ex = name;
    else if (name !== s.ex && !s[field].includes(name)) s[field] = [...s[field], name];
  });
}

function removeSlot(d, i) {
  const name = daySlot(d, i).ex;
  editProgram((p) => { p.days[d].exercises.splice(i, 1); }, `Removed ${name}.`);
}

function habitById(p, id) { return p.habits.find((h) => h.id === id); }

const ACTIONS = {
  "toggle-day": ({ d }) => { expanded.has(d) ? expanded.delete(d) : expanded.add(d); pointerDown = false; renderSections(); },
  type: ({ d, v }) => editProgram((p) => { p.days[d].type = v; }),
  "sets-dec": ({ d, i }) => editSlot(d, i, (s) => { s.sets = Math.max(1, s.sets - 1); }),
  "sets-inc": ({ d, i }) => editSlot(d, i, (s) => { s.sets = Math.min(30, s.sets + 1); }),
  mode: ({ d, i, v }) => editSlot(d, i, (s) => {
    if (v === "sec" && s.sec && !s.reps) return;
    if (v === "reps" && s.reps) return;
    if (v === "sec") { s.sec = [20, 30]; s.reps = null; } else { s.reps = [8, 12]; s.sec = null; }
  }),
  guide: ({ d, i }) => openGuide(daySlot(d, i).ex),
  up: ({ d, i }) => moveSlot(d, i, -1),
  down: ({ d, i }) => moveSlot(d, i, 1),
  swap: ({ d, i }) => pickInto(d, i, "ex", "Swap exercise"),
  remove: ({ d, i }) => removeSlot(d, i),
  "alt-add": ({ d, i }) => pickInto(d, i, "alts", "Add alternate"),
  "alt-del": ({ d, i, k }) => editSlot(d, i, (s) => { s.alts.splice(k, 1); }),
  "rot-add": ({ d, i }) => pickInto(d, i, "rotate", "Add variation"),
  "rot-del": ({ d, i, k }) => editSlot(d, i, (s) => { s.rotate.splice(k, 1); }),
  "add-ex": ({ d }) => addExercise(d),
  copy: ({ d }) => openCopy(d),
  clear: ({ d }) => editProgram((p) => { p.days[d].exercises = []; }, `Cleared ${DAY_NAMES[d]}.`),
  reset: () => confirmAsk("Go back to the default plan? Your edits are removed.", { title: "Reset to default?", ok: "Reset" }).then((yes) => {
    if (!yes) return;
    const prev = clone(state().program);
    ctx.store.update((s) => { s.program = null; });
    offerUndo("Plan reset to default.", () => ctx.store.update((s) => { s.program = prev; }));
  }),
  templates: openTemplates,
  browse: () => pickExercise({ title: "Exercise library", allowCreate: true }).then((n) => { if (n) openGuide(n); }),
  "del-custom": ({ k }) => {
    const item = clone(state().custom[k]);
    ctx.store.update((s) => { s.custom.splice(k, 1); });
    toast(`Deleted ${item.name}.`, { action: "Undo", onAction: () => ctx.store.update((s) => { s.custom.splice(Math.min(k, s.custom.length), 0, item); }) });
  },
  "add-habit": () => editProgram((p) => { p.habits.push({ id: uid(), label: "New habit", detail: "", target: null, unit: "", days: [0, 1, 2, 3, 4, 5, 6], guide: "" }); }),
  "del-habit": (a, el) => { const h = el.dataset.h; editProgram((p) => { p.habits = p.habits.filter((x) => x.id !== h); }, "Habit removed."); },
  "habit-day": (a, el) => editProgram((p) => {
    const h = habitById(p, el.dataset.h), v = a.v * 1;
    if (!h) return;
    h.days = h.days.includes(v) ? h.days.filter((x) => x !== v) : [...h.days, v].sort((x, y) => x - y);
  }),
  "go-settings": () => ctx.go("settings")
};
["block-on", "deload-now", "postpone", "new-block", "undo-override"].forEach((a) => { ACTIONS[a] = () => blockAction(a); });

/** Read the low/high pair of a reps or time row and store it on the slot. */
function saveAmount(el, d, i) {
  const box = el.closest(".plan-amount");
  const lo = num(box.querySelector('[data-f="lo"]').value), hi = num(box.querySelector('[data-f="hi"]').value);
  editSlot(d, i, (s) => {
    const key = s.sec && !s.reps ? "sec" : "reps";
    let a = lo == null && hi == null ? null : [lo ?? hi, hi ?? lo];
    if (a && a[0] > a[1]) a = el.dataset.f === "lo" ? [a[0], a[0]] : [a[1], a[1]];
    s[key] = a ? a.map((x) => Math.max(1, Math.round(x))) : null;
  });
}

const FIELDS = {
  dayName: (p, d, v) => { p.days[d].name = v; },
  dayNote: (p, d, v) => { p.days[d].note = v; },
  dayWarmup: (p, d, v) => { p.days[d].warmup = v; },
  dayTarget: (p, d, v) => { p.days[d].target = num(v); }
};
const SLOT_FIELDS = {
  sets: (s, v) => { s.sets = Math.max(1, Math.min(30, Math.round(num(v) ?? s.sets))); },
  slotNote: (s, v) => { s.note = v; },
  rest: (s, v) => { s.rest = num(v); },
  perSide: (s, v, el) => { s.perSide = el.checked; },
  cycle: (s, v, el, day) => { const dflt = day.type === "gym"; if (el.checked === dflt) delete s.cycle; else s.cycle = el.checked; }
};
const HABIT_FIELDS = {
  hLabel: (h, v) => { h.label = v || "Habit"; },
  hDetail: (h, v) => { h.detail = v; },
  hTarget: (h, v) => { h.target = num(v); },
  hUnit: (h, v) => { h.unit = v; }
};
const TEXT_FIELDS = new Set(["dayName", "dayNote", "dayWarmup", "slotNote", "hLabel", "hDetail", "hUnit"]);

function onField(el) {
  const f = el.dataset.f, a = at(el), v = el.value;
  if (FIELDS[f]) editProgram((p) => FIELDS[f](p, a.d, v));
  else if (f === "lo" || f === "hi") saveAmount(el, a.d, a.i);
  else if (SLOT_FIELDS[f]) editSlot(a.d, a.i, (s, day) => SLOT_FIELDS[f](s, v, el, day));
  else if (HABIT_FIELDS[f]) editProgram((p) => { const h = habitById(p, el.dataset.h); if (h) HABIT_FIELDS[f](h, v); });
}

function bind() {
  on(root, "click", "[data-act]", (e, el) => { const f = ACTIONS[el.dataset.act]; if (f) f(at(el), el); });
  on(root, "input", "[data-f]", (e, el) => { if (TEXT_FIELDS.has(el.dataset.f)) onField(el); });
  on(root, "change", "[data-f]", (e, el) => {
    deferNext = true;
    if (!TEXT_FIELDS.has(el.dataset.f)) onField(el); else render();
    deferNext = false;
  });
  root.addEventListener("pointerdown", () => { pointerDown = true; });
  const released = () => { if (pointerDown) { pointerDown = false; setTimeout(renderSections, 0); } };
  document.addEventListener("pointerup", released);
  document.addEventListener("pointercancel", released);
  root.addEventListener("toggle", (e) => {
    const key = e.target.dataset && e.target.dataset.key;
    if (key) { e.target.open ? openRotate.add(key) : openRotate.delete(key); }
  }, true);
  // After typing stops, catch up on anything the render skipped, unless focus moved to another control.
  root.addEventListener("focusout", (e) => { if (!e.relatedTarget) setTimeout(renderSections, 0); });
}

export default {
  id: "plan",
  title: "Plan",
  mount(el, c) {
    ctx = c; root = el;
    el.innerHTML = SECTIONS.map(([id]) => `<div id="plan-${id}"></div>`).join("");
    bind();
  },
  render
};
