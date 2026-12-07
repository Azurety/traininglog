// Program resolution: slots, habits, day status, streak and the training block
// (RIR ramp + deload week). Pure functions over the state; no DOM.

import { DEFAULT_PROGRAM } from "../../data/plan.js";
import { getExercise } from "./library.js";
import { clone, mondayOf, shift, daysBetween, dow, rangeStr, secStr, isNum } from "./util.js";

export const DAY_TYPES = { gym: "Gym", home: "Home", cardio: "Cardio", rest: "Rest" };

// ---------- slots ----------
const toRange = (v) => {
  if (v == null || v === "") return null;
  if (Array.isArray(v)) { const a = Number(v[0]), b = Number(v[1] ?? v[0]); return Number.isFinite(a) ? [a, Number.isFinite(b) ? b : a] : null; }
  return isNum(v) ? [Number(v), Number(v)] : null;
};
const PER_SIDE = /\b(?:each|per|every)\s+(?:side|leg|arm|way)\b|\/\s*side\b/i;
const LEGACY = /^\s*(\d+(?:\.\d+)?)(?:\s*[–—-]\s*(\d+(?:\.\d+)?))?(?:\s*(s|sec|secs|seconds)\b\.?)?/i;

/** Parse a legacy reps string ("6–8", "10 each side", "30 s hard / 60 s easy") into reps/sec/perSide/note. */
function parseLegacy(str, timed) {
  const m = LEGACY.exec(str);
  if (!m) return { reps: null, sec: null, perSide: PER_SIDE.test(str), note: str.replace(PER_SIDE, "").trim() };
  const range = [Number(m[1]), Number(m[2] ?? m[1])];
  let rest = str.slice(m[0].length);
  const perSide = PER_SIDE.test(rest);
  rest = rest.replace(PER_SIDE, " ").replace(/^[\s,;·/]+|[\s,;·/]+$/g, "").replace(/\s{2,}/g, " ");
  const isSec = !!m[3] || !!timed;
  return { reps: isSec ? null : range, sec: isSec ? range : null, perSide, note: rest };
}

/** Normalize a slot (new or legacy shape) into { ex, sets, reps, sec, perSide, rest, note, alts, rotate, cycle }. */
export function parseSlot(slot) {
  const s = slot || {};
  let reps = null, sec = null, perSide = !!s.perSide, note = s.note ? String(s.note) : "";
  if (typeof s.reps === "string") {
    const p = parseLegacy(s.reps, s.timed);
    reps = p.reps; sec = p.sec; perSide = perSide || p.perSide;
    if (p.note) note = [note, p.note].filter(Boolean).join(", ");
  } else {
    reps = toRange(s.reps);
  }
  if (s.sec != null && s.sec !== "") sec = toRange(typeof s.sec === "string" ? parseLegacy(s.sec, true).sec : s.sec);
  const sets = Math.max(1, Math.round(Number(s.sets)) || 1);
  return {
    ex: String(s.ex ?? s.name ?? ""), sets, reps, sec,
    perSide, rest: isNum(s.rest) ? Number(s.rest) : null, note,
    alts: Array.isArray(s.alts) ? s.alts.map(String) : [], rotate: Array.isArray(s.rotate) ? s.rotate.map(String) : [],
    cycle: typeof s.cycle === "boolean" ? s.cycle : undefined
  };
}

/** "4 × 6–8 @ RIR 2", "3 × 20–30 s each side", "3 × 12–15 · slow". */
export function formatSlot(slot, { sets, rir } = {}) {
  const n = sets ?? slot.sets;
  let amount = "";
  if (slot.sec) amount = slot.sec[1] < 60 && slot.sec[0] < 60 ? `${rangeStr(slot.sec)} s` : slot.sec[0] === slot.sec[1] ? secStr(slot.sec[0]) : `${secStr(slot.sec[0])}–${secStr(slot.sec[1])}`;
  else if (slot.reps) amount = rangeStr(slot.reps);
  let out = amount ? `${n} × ${amount}` : `${n} ${n === 1 ? "set" : "sets"}`;
  if (slot.perSide) out += " each side";
  if (rir != null) out += ` @ RIR ${rir}`;
  if (slot.note) out += ` · ${slot.note}`;
  return out;
}

/** A sensible new slot for an exercise, based on how it is logged (reps, a timed hold or cardio minutes). */
export function defaultSlot(name) {
  const kind = getExercise(name)?.kind;
  if (kind === "cardio") return { ex: name, sets: 1, sec: [1200, 1800] };
  if (kind === "time") return { ex: name, sets: 3, sec: [30, 45] };
  return { ex: name, sets: 3, reps: [8, 12] };
}

// ---------- program ----------
/** The normalized program: 7 parsed days, habits and extras. Never mutates its input. */
export function getProgram(state) {
  const p = clone((state && state.program) || DEFAULT_PROGRAM);
  const src = Array.isArray(p.days) ? p.days : [];
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = src[i] || {};
    const exercises = (Array.isArray(d.exercises) ? d.exercises : []).map(parseSlot);
    const type = DAY_TYPES[d.type] ? d.type : exercises.length ? "home" : "rest";
    return { name: d.name || DAY_TYPES[type], type, note: d.note || "", warmup: d.warmup || "", target: isNum(d.target) ? Number(d.target) : null, exercises };
  });
  const habits = (Array.isArray(p.habits) ? p.habits : []).filter((h) => h && h.id).map((h) => ({
    id: String(h.id), label: h.label || String(h.id), detail: h.detail || "", target: isNum(h.target) ? Number(h.target) : null,
    unit: h.unit || "", days: Array.isArray(h.days) ? h.days.map(Number) : [0, 1, 2, 3, 4, 5, 6], guide: h.guide || ""
  }));
  return { name: p.name || "Program", habits, days, extras: Array.isArray(p.extras) ? p.extras : [] };
}

/** The program day for the weekday of dateStr. */
export const dayTemplate = (state, dateStr) => getProgram(state).days[dow(dateStr)];

/** Habits scheduled on that date with their done flag and count. */
export function habitsFor(state, dateStr) {
  const d = state.days[dateStr] || {}, w = dow(dateStr);
  return getProgram(state).habits.filter((h) => h.days.includes(w)).map((h) => ({
    id: h.id, label: h.label, detail: h.detail, target: h.target, unit: h.unit, guide: h.guide, done: !!d[h.id], count: d[h.id + "Count"] ?? null
  }));
}

/** What the date requires: habit ids and whether a session is planned. */
export const needs = (state, dateStr) => ({ habits: habitsFor(state, dateStr).map((h) => h.id), session: dayTemplate(state, dateStr).type !== "rest" });

/** "done" | "part" | "none"; a day with nothing required counts as done. */
export function dayStatus(state, dateStr) {
  const d = state.days[dateStr] || {}, n = needs(state, dateStr);
  const req = [...n.habits.map((id) => !!d[id]), ...(n.session ? [!!d.session] : [])];
  const got = req.filter(Boolean).length;
  return got === req.length ? "done" : got ? "part" : "none";
}

/** Consecutive done days ending today (or yesterday if today isn't done yet). */
export function streak(state, todayStr) {
  let d = todayStr, n = 0;
  if (dayStatus(state, d) !== "done") d = shift(d, -1);
  while (n < 3650 && dayStatus(state, d) === "done") { n++; d = shift(d, -1); }
  return n;
}

// ---------- training block ----------
const labelFor = (rir, deload) => (deload ? "Deload" : rir >= 3 ? "Base" : rir === 2 ? "Build" : "Push");

function autoRir(cycle, i) {
  const n = Math.max(1, cycle.length - 1);
  if (Array.isArray(cycle.rir) && cycle.rir.length) return Number(cycle.rir[i] ?? cycle.rir[cycle.rir.length - 1]);
  return n === 1 ? 2 : Math.round(3 - (2 * i) / (n - 1));
}

/** Info for one Monday, without the next-deload scan. */
function weekInfo(cycle, weekStart) {
  const starts = [...(cycle.starts || [])].map(mondayOf).sort();
  const length = Math.max(2, Math.round(Number(cycle.length) || 5));
  const c = { ...cycle, length };
  let idx = -1;
  starts.forEach((s, i) => { if (s <= weekStart) idx = i; });
  if (idx < 0) return { enabled: true, beforeStart: true, deload: false, rir: null, label: "", block: 0, week: 0, length, forced: false, weekStart };
  const since = Math.floor(daysBetween(starts[idx], weekStart) / 7);
  const week = (since % length) + 1;
  const ov = (cycle.overrides || {})[weekStart];
  const deload = ov === "deload" ? true : ov === "train" ? false : week === length;
  const rir = deload ? Number(cycle.deloadRir ?? 4) : autoRir(c, Math.min(week - 1, length - 2));
  return { enabled: true, beforeStart: false, block: idx + 1, week, length, deload, forced: ov === "deload" || ov === "train", rir, label: labelFor(rir, deload), weekStart, cycleStart: shift(weekStart, -7 * (week - 1)) };
}

/**
 * Block number for a week: counts the weeks that begin a block (week 1) since the first
 * start. A forced deload that lands on week 1 of a wrapped cycle (a postponed deload)
 * belongs to the block before it, unless a block was explicitly started that Monday.
 */
function blockNumber(cycle, weekStart) {
  const starts = [...new Set((cycle.starts || []).map(mondayOf))].sort();
  if (!starts.length || weekStart < starts[0]) return 0;
  const explicit = new Set(starts);
  let n = 0;
  for (let ws = starts[0]; ws <= weekStart; ws = shift(ws, 7)) {
    const w = weekInfo(cycle, ws);
    if (w.week === 1 && (explicit.has(ws) || !(w.forced && w.deload))) n++;
  }
  return n;
}

/** Block/week/RIR/deload info for the Monday-based week containing dateStr. */
export function cycleWeek(cycle, dateStr) {
  const weekStart = mondayOf(dateStr);
  if (!cycle || !cycle.enabled) return { enabled: false, deload: false, rir: null, label: "", weekStart, forced: false, block: 0, week: 0, length: cycle?.length ?? 0, nextDeload: null, weeksToDeload: null };
  const info = weekInfo(cycle, weekStart);
  let nextDeload = null, weeksToDeload = null;
  for (let k = 0; k <= 104; k++) {
    const ws = shift(weekStart, 7 * k);
    if (weekInfo(cycle, ws).deload) { nextDeload = ws; weeksToDeload = k; break; }
  }
  const { cycleStart, ...out } = info;
  if (!info.beforeStart) out.block = blockNumber(cycle, weekStart);
  return { ...out, nextDeload, weeksToDeload };
}

/** The weeks of the block containing dateStr (the first block if before the start). */
export function blockWeeks(cycle, dateStr) {
  if (!cycle || !cycle.enabled) return [];
  const cur = weekInfo(cycle, mondayOf(dateStr));
  const first = [...(cycle.starts || [])].map(mondayOf).sort()[0];
  const start = cur.beforeStart ? first : cur.cycleStart;
  if (!start) return [];
  return Array.from({ length: cur.length }, (_, i) => {
    const ws = shift(start, 7 * i), w = weekInfo(cycle, ws);
    return { weekStart: ws, week: w.week, deload: w.deload, rir: w.rir, label: w.label, current: ws === mondayOf(dateStr) };
  });
}

const naturalDeload = (cycle, ws) => weekInfo({ ...cycle, overrides: {} }, ws).deload;
const sortedStarts = (cycle) => [...new Set((cycle.starts || []).map(mondayOf))].sort();

/** This week becomes a deload; the next block starts next Monday. Returns a new cycle. */
export function deloadNow(cycle, todayStr) {
  const c = clone(cycle), m = mondayOf(todayStr), next = shift(m, 7);
  c.starts = [...sortedStarts(c).filter((s) => s <= m), next];
  c.overrides = Object.fromEntries(Object.entries(c.overrides || {}).filter(([k]) => k < m));
  if (!naturalDeload(c, m)) c.overrides[m] = "deload";
  return c;
}

/** This week trains, next week deloads, the next block starts after that. Returns a new cycle. */
export function postponeDeload(cycle, todayStr) {
  const c = clone(cycle), m = mondayOf(todayStr), next = shift(m, 7);
  c.starts = [...sortedStarts(c).filter((s) => s <= m), shift(m, 14)];
  c.overrides = Object.fromEntries(Object.entries(c.overrides || {}).filter(([k]) => k < m));
  if (naturalDeload(c, m)) c.overrides[m] = "train";
  if (!naturalDeload(c, next)) c.overrides[next] = "deload";
  return c;
}

/** A new block starts this Monday; later starts and overrides are dropped. Returns a new cycle. */
export function startBlock(cycle, todayStr) {
  const c = clone(cycle), m = mondayOf(todayStr);
  c.starts = [...new Set([...sortedStarts(c).filter((s) => s <= m), m])].sort();
  c.overrides = Object.fromEntries(Object.entries(c.overrides || {}).filter(([k]) => k < m));
  return c;
}

/** Remove the deload/train override of one week. Returns a new cycle. */
export function clearOverride(cycle, weekStart) {
  const c = clone(cycle);
  c.overrides = { ...(c.overrides || {}) };
  delete c.overrides[mondayOf(weekStart)];
  return c;
}

// ---------- resolved slots ----------
/** The day's slots: rotation by block, one-off swaps, then added exercises. */
export function slotsFor(state, dateStr) {
  const day = dayTemplate(state, dateStr), d = state.days[dateStr] || {};
  const week = cycleWeek(state.settings.cycle, dateStr);
  const swaps = d.swaps || {};
  const out = day.exercises.map((slot, index) => {
    let ex = slot.ex;
    if (slot.rotate.length && week.enabled) ex = slot.rotate[(Math.max(week.block, 1) - 1) % slot.rotate.length];
    const base = ex; // after rotation, before a one-off swap
    const swap = swaps[slot.ex] ?? swaps[ex];
    const swapped = !!swap && swap !== ex;
    if (swap) ex = swap;
    return { ...slot, index, planned: slot.ex, base, ex, swapped, added: false, follows: slot.cycle ?? day.type === "gym" };
  });
  (Array.isArray(d.added) ? d.added : []).forEach((a) => {
    const slot = parseSlot(a);
    out.push({ ...slot, index: out.length, planned: slot.ex, base: slot.ex, swapped: false, added: true, follows: slot.cycle === true });
  });
  return out;
}
