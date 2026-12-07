// The Today tab: day navigation, check-offs, readiness, the day's plan and the workout entry point.
import { esc, fmt, shift, mondayOf, dow, kgStr, isNum, clamp } from "../core/util.js";
import { habitsFor, needs, dayTemplate, slotsFor, cycleWeek, deloadNow } from "../core/program.js";
import { suggest } from "../core/progression.js";
import { deloadSignals } from "../core/stats.js";
import { canonicalName } from "../core/library.js";
import { $, on, toast, confirmAsk } from "./dom.js";
import { openGuide } from "./guide.js";
import { pickExercise } from "./picker.js";
import { openSession } from "./session.js";
import { deloadRule } from "./hero.js";

let ctx = null, root = null, sel = null; // sel = null follows today
const cache = new Map();
let noteTimer = null, readyOpen = false;

const date = () => sel || ctx.today();
const isFuture = () => date() > ctx.today();
const state = () => ctx.store.state;

// Make sure s.days[date] exists, then return it.
function ensureDay(s, dt) {
  s.days[dt] = Object.assign(s.days[dt] || {}, { date: dt });
  return s.days[dt];
}
const change = (fn) => ctx.store.update((s) => fn(ensureDay(s, date()), s));

// Replace a region's HTML unless the user is typing in it.
function setHtml(id, html) {
  const node = $(`#${id}`, root);
  const a = document.activeElement;
  if (a && node.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (cache.get(id) === html) return;
  cache.set(id, html);
  node.innerHTML = html;
}

// ---------- sections ----------
function bannersHtml(dt) {
  const s = state(), cycle = s.settings.cycle, week = cycleWeek(cycle, dt);
  if (week.deload) {
    return `<div class="note deload"><b>Deload week</b>Easier on purpose: ${esc(deloadRule(cycle))}. Home sessions, walks and jump rope stay the same.</div>`;
  }
  const today = ctx.today();
  if (mondayOf(dt) !== mondayOf(today)) return "";
  let dismissed = null;
  try { dismissed = sessionStorage.getItem("deloadDismissed"); } catch (e) { /* ignore */ }
  if (dismissed === mondayOf(today)) return "";
  const sig = deloadSignals(s, today);
  if (!sig.suggest) return "";
  return `<div class="note warn"><b>A deload might help this week</b><ul>${sig.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
    <div class="row"><button type="button" class="btn small" data-act="deload-now">Deload this week</button><button type="button" class="btn small ghost" data-act="deload-skip">Not now</button></div></div>`;
}

const READY = [
  ["sleep", "Sleep", ["Poor", "OK", "Good"]],
  ["energy", "Energy", ["Poor", "OK", "Good"]],
  ["soreness", "Soreness", ["Very sore", "A bit", "Fresh"]]
];

function readyHtml(dt) {
  const r = state().days[dt]?.readiness || {};
  const vals = READY.map(([k]) => Number(r[k])).filter(Number.isFinite);
  const avg = vals.length >= 2 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  const rows = READY.map(([k, label, opts]) => `
    <div class="ready-row"><span id="rd-${k}">${label}</span>
      <div class="seg" role="group" aria-labelledby="rd-${k}">${opts.map((o, i) => `<button type="button" data-ready="${k}" data-v="${i + 1}" aria-pressed="${Number(r[k]) === i + 1}">${o}</button>`).join("")}</div>
    </div>`).join("");
  const hint = avg != null && avg <= 1.7 ? `<div class="note">Lighter loads or fewer sets are fine today. Warm up first, then decide how it feels.</div>` : "";
  return `<details class="ready"${vals.length || readyOpen ? " open" : ""}><summary>How are you today? <span class="muted">&nbsp;optional</span></summary>${rows}${hint}</details>`;
}

function checksHtml(dt) {
  const s = state(), d = s.days[dt] || {}, dis = isFuture() ? " disabled" : "";
  const out = habitsFor(s, dt).map((h) => {
    const hasNum = h.target != null;
    const sub = hasNum ? (h.detail ? `${h.detail} · ${h.target} ${h.unit} minimum` : `${h.target} ${h.unit}`) : h.detail;
    return `<div class="chk">
      <input type="checkbox" id="chk-${esc(h.id)}" data-hab="${esc(h.id)}"${h.done ? " checked" : ""}${dis}>
      <label class="t" for="chk-${esc(h.id)}"><b>${esc(h.label)}</b>${sub ? `<span class="muted">${esc(sub)}</span>` : ""}</label>
      ${hasNum ? `<input class="num" type="number" inputmode="numeric" min="0" step="1" data-count="${esc(h.id)}" value="${esc(h.count ?? "")}" placeholder="${h.target}" aria-label="${esc(h.label)} (${esc(h.unit)})"${dis}>` : ""}
      ${h.guide ? `<button type="button" class="icon-btn chk-guide" data-guide="${esc(h.guide)}" aria-label="${esc(h.label)} form guide">?</button>` : ""}
    </div>`;
  });
  if (needs(s, dt).session) {
    const day = dayTemplate(s, dt), cardio = day.type === "cardio";
    const sub = day.warmup ? `Warm-up: ${day.warmup}` : day.note;
    out.push(`<div class="chk">
      <input type="checkbox" id="chk-session" data-hab="session"${d.session ? " checked" : ""}${dis}>
      <label class="t" for="chk-session"><b>${esc(day.name)}</b>${sub ? `<span class="muted">${esc(sub)}</span>` : ""}</label>
      ${cardio ? `<input class="num" type="number" inputmode="numeric" min="0" step="1" data-count="sessionMin" value="${esc(d.sessionMin ?? "")}" placeholder="${day.target ?? "min"}" aria-label="Minutes"${dis}>` : ""}
    </div>`);
  }
  return out.join("");
}

// One row of the day's plan.
function rowHtml(s, dt, slot, week, nAdded0) {
  const sug = suggest(s, slot, dt, week);
  const logged = s.lifts.some((l) => l.date === dt && canonicalName(l.ex) === canonicalName(slot.ex));
  const badges = [slot.swapped ? "Swapped" : "", slot.added ? "Added" : ""].map((b) => (b ? `<span class="badge">${b}</span>` : "")).join(" ")
    + (sug.deload ? ` <span class="badge deload">Deload</span>` : "");
  const kg = sug.kg > 0 ? `<b>${kgStr(sug.kg)} kg</b> · ` : "";
  const extra = sug.action === "harder" && sug.harder && !sug.reason.includes(sug.harder) ? ` Try ${esc(sug.harder)}.` : "";
  const i = slot.index;
  const act = slot.added
    ? `<button type="button" class="del" data-act="remove" data-i="${i - nAdded0}" aria-label="Remove ${esc(slot.ex)}">×</button>`
    : `<button type="button" class="btn small ghost" data-act="${slot.swapped ? "unswap" : "swap"}" data-i="${i}">${slot.swapped ? "Undo swap" : "Swap"}</button>`;
  return `<li>
    <button type="button" class="tp-main" data-act="open" data-i="${i}"><span><b>${esc(slot.ex)}</b> ${badges}${logged ? ' <span class="tp-done" aria-label="Logged">✓</span>' : ""}</span>
      <span class="muted">${esc(sug.display)}</span><span class="tp-sug">${kg}${esc(sug.reason)}${extra}</span></button>
    <button type="button" class="icon-btn" data-act="guide" data-i="${i}" aria-label="Form guide for ${esc(slot.ex)}">?</button>${act}</li>`;
}

function planHtml(dt) {
  const s = state(), week = cycleWeek(s.settings.cycle, dt), slots = slotsFor(s, dt), day = dayTemplate(s, dt);
  const nAdded0 = slots.filter((x) => !x.added).length;
  const list = slots.length ? `<ul class="tp">${slots.map((x) => rowHtml(s, dt, x, week, nAdded0)).join("")}</ul>` : `<p class="empty">${esc(day.note || "No exercises planned for this day.")}</p>`;
  const note = slots.length && day.note ? `<p class="muted">${esc(day.note)}</p>` : "";
  return `<div class="tp-head"><h3>${esc(day.name)}</h3><span class="muted">${slots.length ? "Tap an exercise to log it" : ""}</span></div>${note}${list}
    <button type="button" class="btn ghost wide" data-act="add">Add exercise</button>`;
}

function startHtml(dt) {
  const s = state(), slots = slotsFor(s, dt), draft = ctx.store.draft.get();
  if (draft && draft.date === dt) return `<button type="button" class="btn big" data-act="start">Resume workout</button>`;
  const other = draft && draft.date !== dt
    ? `<p class="note">A workout from ${esc(fmt(draft.date))} is unfinished. <button type="button" class="link" data-act="resume-other" data-d="${esc(draft.date)}">Resume</button> · <button type="button" class="link" data-act="discard-other">Discard</button></p>` : "";
  if (!slots.length || isFuture()) return other;
  return `${other}<button type="button" class="btn big" data-act="start">Start workout</button>`;
}

// ---------- render ----------
function render() {
  const dt = date(), today = ctx.today();
  $("#td-title", root).textContent = dt === today ? `Today · ${fmt(dt)}` : fmt(dt);
  const input = $("#td-date", root);
  if (document.activeElement !== input) input.value = dt;
  $("#td-back", root).hidden = dt === today;
  setHtml("td-cta", dow(dt) === 0 ? `<div class="cta"><div><b>Sunday review</b><span class="muted">Look back at the week and plan the next</span></div><button type="button" class="btn" data-act="review">Open</button></div>` : "");
  setHtml("td-banners", bannersHtml(dt));
  setHtml("td-ready", readyHtml(dt));
  setHtml("td-checks", checksHtml(dt));
  setHtml("td-plan", planHtml(dt));
  setHtml("td-start", startHtml(dt));
  const ta = $("#td-note", root);
  const saved = state().days[dt]?.note || "";
  if (document.activeElement !== ta && ta.value !== saved) ta.value = saved;
  ta.dataset.date = dt;
}

const goDate = (dt) => { sel = dt === ctx.today() ? null : dt; render(); };

// ---------- actions ----------
function setReady(k, v) {
  change((d) => {
    d.readiness = { ...(d.readiness || {}) };
    if (Number(d.readiness[k]) === v) delete d.readiness[k]; else d.readiness[k] = v;
    if (!Object.keys(d.readiness).length) delete d.readiness;
  });
}

function setHabit(id, on_) { change((d) => { d[id] = on_; }); }

function setCount(key, raw) {
  const v = raw === "" ? null : Number(raw);
  const base = key === "sessionMin" ? "session" : key;
  const target = key === "sessionMin" ? dayTemplate(state(), date()).target : habitsFor(state(), date()).find((h) => h.id === key)?.target;
  change((d) => {
    const field = key === "sessionMin" ? "sessionMin" : key + "Count";
    if (v == null || !isNum(v)) delete d[field]; else d[field] = v;
    if (v != null && target != null && v >= target) d[base] = true; // reaching the target ticks it; dropping below doesn't untick
  });
}

async function swap(i) {
  const slot = slotsFor(state(), date())[i];
  const name = await pickExercise({ title: "Swap for this day", current: slot.ex, suggest: slot.alts });
  if (name) change((d) => { d.swaps = { ...(d.swaps || {}), [slot.planned]: name }; });
}

const unswap = (i) => { const slot = slotsFor(state(), date())[i]; change((d) => { if (d.swaps) delete d.swaps[slot.planned]; }); };

async function addExercise() {
  const name = await pickExercise({ title: "Add exercise" });
  if (name) change((d) => { d.added = [...(d.added || []), { ex: name, sets: 3, reps: [8, 12] }]; });
}

function removeAdded(k) {
  const dt = date(), item = state().days[dt]?.added?.[k];
  if (!item) return;
  change((d) => { d.added.splice(k, 1); });
  toast(`Removed ${item.ex}`, { action: "Undo", onAction: () => ctx.store.update((s) => { const d = ensureDay(s, dt); d.added = d.added || []; d.added.splice(k, 0, item); }) });
}

function openGuideFor(i) {
  const s = state(), slot = slotsFor(s, date())[i];
  const sug = suggest(s, slot, date(), cycleWeek(s.settings.cycle, date()));
  openGuide(slot.ex, { prescription: sug.display, swapLabel: "Swap", onSwap: (name) => { if (!slot.added) change((d) => { d.swaps = { ...(d.swaps || {}), [slot.planned]: name }; }); } });
}

function onNoteInput(el) {
  clearTimeout(noteTimer);
  const dt = el.dataset.date, text = el.value;
  noteTimer = setTimeout(() => saveNote(dt, text), 500);
}
function saveNote(dt, text) {
  clearTimeout(noteTimer);
  if ((ctx.store.state.days[dt]?.note || "") === text) return;
  ctx.store.update((s) => { const d = ensureDay(s, dt); if (text.trim()) d.note = text; else delete d.note; });
}

// ---------- view ----------
export default {
  id: "today",
  title: "Today",

  mount(el, c) {
    ctx = c; root = el;
    el.innerHTML = `
      <div class="td-nav">
        <button type="button" class="icon-btn" data-act="prev" aria-label="Previous day">‹</button>
        <h2 id="td-title"></h2>
        <button type="button" class="icon-btn" data-act="next" aria-label="Next day">›</button>
      </div>
      <div class="row between"><button type="button" class="link td-back" id="td-back" data-act="now" hidden>Back to today</button>
        <label class="vh" for="td-date">Pick a date</label><input type="date" id="td-date"></div>
      <div id="td-cta"></div><div id="td-banners"></div><div id="td-ready"></div><div id="td-checks"></div>
      <div id="td-plan"></div><div id="td-start" class="start"></div>
      <div class="day-note"><label for="td-note">Notes for this day</label><textarea id="td-note" placeholder="How did it go?"></textarea></div>`;

    on(el, "click", "[data-act]", (e, b) => {
      const a = b.dataset.act, i = Number(b.dataset.i);
      if (a === "prev") goDate(shift(date(), -1));
      else if (a === "next") goDate(shift(date(), 1));
      else if (a === "now") goDate(ctx.today());
      else if (a === "review") ctx.go("review");
      else if (a === "deload-now") ctx.store.update((s) => { s.settings.cycle = deloadNow(s.settings.cycle, ctx.today()); });
      else if (a === "deload-skip") { try { sessionStorage.setItem("deloadDismissed", mondayOf(ctx.today())); } catch (er) { /* ignore */ } render(); }
      else if (a === "open") ctx.go("lifts", { ex: slotsFor(state(), date())[i].ex, date: date() });
      else if (a === "guide") openGuideFor(i);
      else if (a === "swap") swap(i);
      else if (a === "unswap") unswap(i);
      else if (a === "remove") removeAdded(i);
      else if (a === "add") addExercise();
      else if (a === "start") openSession(ctx, date());
      else if (a === "resume-other") openSession(ctx, b.dataset.d);
      else if (a === "discard-other") confirmAsk("Discard the unfinished workout? Its entered sets will be lost.", { title: "Discard workout", ok: "Discard" }).then((ok) => { if (ok) { ctx.store.draft.clear(); render(); } });
    });
    el.addEventListener("toggle", (e) => { if (e.target.classList?.contains("ready")) readyOpen = e.target.open; }, true);
    on(el, "click", "[data-guide]", (e, b) => openGuide(b.dataset.guide));
    on(el, "click", "[data-ready]", (e, b) => setReady(b.dataset.ready, Number(b.dataset.v)));
    on(el, "change", "[data-hab]", (e, b) => setHabit(b.dataset.hab, b.checked));
    on(el, "change", "[data-count]", (e, b) => setCount(b.dataset.count, b.value.trim()));
    on(el, "change", "#td-date", (e, b) => { if (b.value) goDate(b.value); });
    on(el, "input", "#td-note", (e, b) => onNoteInput(b));
    on(el, "change", "#td-note", (e, b) => saveNote(b.dataset.date, b.value));
    // Re-render parts that were skipped while an input had focus.
    el.addEventListener("focusout", () => setTimeout(() => { if (el.classList.contains("on")) render(); }, 0));
    // The workout draft changes outside the store (session.js tells us).
    document.addEventListener("session-change", () => { if (el.classList.contains("on")) render(); });
  },

  show(c, params) { sel = params.date && params.date !== c.today() ? params.date : null; },

  render() { render(); },

  dayChanged() { /* sel === null already follows today */ }
};
