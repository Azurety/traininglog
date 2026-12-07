// Set statistics, personal records, next-session suggestions (double progression),
// warm-ups and plate maths. Pure functions; no DOM.

import { exerciseOrStub, canonicalName, getExercise } from "./library.js";
import { formatSlot } from "./program.js";
import { byDate, roundTo, floorTo, kgStr, plural } from "./util.js";

/** Epley estimated 1RM; reps capped at 12; 0 when kg or reps is not positive. */
export const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? kg * (1 + Math.min(reps, 12) / 30) : 0);

/** The lift's sets without warm-ups. */
export const workingSets = (lift) => (lift.sets || []).filter((s) => !s.warmup);

/** { top, volume, reps, e1rm, sets, secs, partials } over working sets (partials never count as reps). */
export function liftStats(lift) {
  const out = { top: 0, volume: 0, reps: 0, e1rm: 0, sets: 0, secs: 0, partials: 0, bestReps: 0, bestSec: 0, km: 0 };
  workingSets(lift).forEach((s) => {
    const kg = Number(s.kg) || 0, r = Number(s.r) || 0;
    out.bestReps = Math.max(out.bestReps, r);
    out.bestSec = Math.max(out.bestSec, Number(s.sec) || 0);
    out.km += Number(s.km) || 0;
    out.top = Math.max(out.top, kg);
    out.volume += kg * r;
    out.reps += r;
    out.e1rm = Math.max(out.e1rm, e1rm(kg, r));
    out.sets++;
    out.secs += Number(s.sec) || 0;
    out.partials += Number(s.partials) || 0;
  });
  return out;
}

const same = (a, b) => a === b || canonicalName(a) === canonicalName(b);

/** All lifts of an exercise, sorted by date then timestamp. */
export const liftsFor = (state, ex) => state.lifts.filter((l) => same(l.ex, ex)).sort(byDate);

/** The most recent lift of an exercise before (or on) a date, or null. */
export function lastSession(state, ex, beforeDate, { inclusive = false, skipDeload = false } = {}) {
  return liftsFor(state, ex)
    .filter((l) => (inclusive ? l.date <= beforeDate : l.date < beforeDate) && !(skipDeload && l.deload) && workingSets(l).length)
    .at(-1) || null;
}

const HEAVY_PATTERNS = new Set(["Squat", "Hinge", "Horizontal push", "Vertical push"]);

/** Rest seconds for a slot: slot.rest, else 150 for heavy barbell lifts, else the default / 45 s; 0 for cardio. */
export function restFor(slot, exercise, settings) {
  if (slot && slot.rest != null) return slot.rest;
  if (exercise.kind === "cardio") return 0;
  if ((exercise.equipment === "barbell" || exercise.equipment === "trap-bar") && HEAVY_PATTERNS.has(exercise.pattern)) return 150;
  if (exercise.kind === "weight") return settings?.rest?.default ?? 90;
  return 45;
}

// ---------- suggestions ----------
const hasLow = (sets, lo, field) => sets.some((s) => (Number(s[field]) || 0) < lo);

/** Next-session prescription for a slot (double progression, deload aware). */
export function suggest(state, slot, dateStr, week) {
  const settings = state.settings, cycle = settings.cycle;
  const exercise = exerciseOrStub(slot.ex), kind = exercise.kind, weighted = kind === "weight";
  const follows = !!slot.follows, deload = follows && !!week?.deload;
  // RIR only means something for rep sets: not for timed holds, intervals, cardio or mobility.
  const repBased = kind !== "time" && kind !== "cardio" && !["Conditioning", "Mobility"].includes(exercise.pattern) && !(slot.sec && !slot.reps);
  const rir = follows && repBased ? (deload ? cycle.deloadRir : week?.rir ?? null) : null;
  const inc = exercise.increment > 0 ? exercise.increment : weighted ? 2.5 : 0;
  const rest = restFor(slot, exercise, settings);
  const timed = !!slot.sec && !slot.reps;
  const [lo, hi] = timed ? slot.sec : slot.reps || [null, null];
  const hist = liftsFor(state, slot.ex).filter((l) => l.date < dateStr && workingSets(l).length);
  const nonDeload = hist.filter((l) => !l.deload);
  const baseline = nonDeload.at(-1) || hist.at(-1) || null;
  const out = { ex: slot.ex, kind, sets: slot.sets, reps: slot.reps, sec: slot.sec, perSide: slot.perSide, rest, note: slot.note, rir, deload, increment: inc, kg: null, targetReps: null, targetSec: null, action: "new", reason: "", harder: null, last: baseline, display: "" };
  const finish = () => { out.display = formatSlot(slot, { sets: out.sets, rir }); return out; };
  if (lo == null) { // no rep/time target: just carry the last weight
    out.action = baseline ? "repeat" : "new";
    out.kg = baseline && liftStats(baseline).top > 0 ? liftStats(baseline).top : null;
    out.reason = baseline ? "Repeat last time." : "First time: choose a comfortable effort.";
    return finish();
  }

  const sets = baseline ? workingSets(baseline) : [];
  const top = baseline ? liftStats(baseline).top : 0;
  const hasKg = top > 0; // bodyweight with added kg keeps its kg
  if (hasKg) out.kg = top;
  const field = timed ? "sec" : "r";
  const atTop = sets.filter((s) => !weighted || (Number(s.kg) || 0) === top);
  const amounts = sets.map((s) => Number(s[field]) || 0);

  if (!baseline || (weighted && !hasKg && !timed)) {
    out.action = "new"; out.kg = null;
    if (timed) { out.targetSec = hi; out.reason = `First time: aim for ${hi} s per set.`; }
    else { out.targetReps = hi; out.reason = weighted ? `First time: pick a weight you could lift about ${hi + (rir ?? 2)} times` : `First time: aim for ${hi} reps with good form.`; }
  } else if (atTop.length >= Math.min(slot.sets, sets.length || 1) && atTop.length >= Math.min(slot.sets, 2) && atTop.every((s) => (Number(s[field]) || 0) >= hi)) {
    // Every prescribed set reached the top of the range at the top weight.
    // If logged RIR shows every set was 2+ reps easier than the target, jump twice as far.
    const easy = weighted && rir != null && atTop.every((s) => s.rir != null && s.rir >= rir + 2);
    const step = easy ? inc * 2 : inc;
    if (timed) { out.action = "increase"; out.targetSec = hi + 5; out.reason = `Held ${hi} s on every set last time → try ${hi + 5} s`; }
    else if (weighted && exercise.assisted) { out.action = "increase"; out.kg = Math.max(0, top - step); out.targetReps = lo; out.reason = `Hit ${hi} reps on every set last time → ${kgStr(step)} kg less assistance`; }
    else if (weighted) { out.action = "increase"; out.kg = top + step; out.targetReps = lo; out.reason = `Hit ${hi} reps on every set${easy ? " with reps to spare" : ""} last time → +${kgStr(step)} kg`; }
    else if (kind === "bodyweight" || kind === "band") {
      const h = exercise.harder ? getExercise(exercise.harder) : null;
      out.action = "harder"; out.harder = h ? h.name : null; out.targetReps = h ? lo : hi + 1;
      out.reason = h ? `Hit ${hi} reps on every set last time → try ${h.name}` : `Hit ${hi} reps on every set last time → add a rep`;
    } else { out.action = "increase"; out.targetReps = hi + 1; out.reason = `Hit ${hi} reps on every set last time → add a rep`; }
  } else {
    const pool = nonDeload.includes(baseline) ? nonDeload : hist, prev = pool[pool.indexOf(baseline) - 1];
    const twoMisses = !timed && weighted && prev && hasLow(sets, lo, "r") && hasLow(workingSets(prev), lo, "r");
    if (twoMisses) {
      let kg = Math.max(0, roundTo(top * (exercise.assisted ? 1.1 : 0.9), inc));
      if (!exercise.assisted && kg >= top) kg = Math.max(0, top - inc);
      if (exercise.assisted && kg <= top) kg = top + inc;
      out.action = "reduce"; out.kg = kg; out.targetReps = hi;
      out.reason = exercise.assisted ? `Missed ${lo} reps in two sessions → ${kgStr(kg)} kg assistance` : `Missed ${lo} reps in two sessions → drop to ${kgStr(kg)} kg`;
    } else {
      out.action = "repeat";
      const unit = timed ? " s" : "";
      const next = Math.min(hi, Math.max(lo, Math.min(...amounts) + 1));
      if (timed) out.targetSec = next; else out.targetReps = next;
      out.reason = `${weighted && hasKg ? "Same weight" : "Same again"}; beat ${amounts.join(", ")}${unit}`;
    }
  }

  if (deload) {
    const style = cycle.style || "both";
    const cutSets = style === "volume" || style === "both", cutLoad = style === "intensity" || style === "both";
    out.sets = timed ? Math.max(1, Math.round(slot.sets / 2)) : cutSets ? Math.max(1, Math.round((slot.sets * cycle.setsPct) / 100)) : slot.sets;
    // Deload loads use a fine step (at most 2.5 kg) so rounding doesn't cut far more than loadPct.
    const fine = Math.min(inc, 2.5);
    if (hasKg && weighted && cutLoad) out.kg = exercise.assisted ? roundTo(top * (200 - cycle.loadPct) / 100, fine) : floorTo(top * (cycle.loadPct / 100), fine);
    else if (hasKg) out.kg = top;
    out.action = "deload"; out.harder = null; out.targetReps = timed ? null : lo; out.targetSec = timed ? lo : null;
    const load = hasKg && weighted ? (cutLoad ? ` at ${cycle.loadPct}%` : ", same weight") : "";
    out.reason = `Deload week: ${plural(out.sets, "set")}${load}${rir != null ? ` · stop ${rir} reps short` : ""}`;
  }
  return finish();
}

// ---------- warm-ups and plates ----------
/** Warm-up ramp for a target weight: bar × 10, then 40/60/80% of the target. */
export function warmupSets(targetKg, { barKg = 20, step = 2.5 } = {}) {
  if (!(targetKg >= barKg + 10)) return [];
  const out = [{ kg: barKg, r: 10, warmup: true }];
  [[0.4, 5], [0.6, 3], [0.8, 2]].forEach(([f, r]) => {
    const kg = Math.max(barKg, roundTo(targetKg * f, step));
    if (kg > out.at(-1).kg && kg < targetKg) out.push({ kg, r, warmup: true });
  });
  return out;
}

/** Plates per side for a barbell weight (greedy): { perSide, remainder, total }. */
export function platesFor(kg, barKg = 20, plates = [25, 20, 15, 10, 5, 2.5, 1.25]) {
  if (!(kg > barKg)) return { perSide: [], remainder: 0, total: barKg };
  let left = (kg - barKg) / 2;
  const perSide = [];
  [...plates].sort((a, b) => b - a).forEach((p) => { while (p > 0 && left + 1e-9 >= p) { perSide.push(p); left -= p; } });
  const total = Math.round((barKg + 2 * perSide.reduce((a, b) => a + b, 0)) * 1000) / 1000;
  return { perSide, remainder: Math.round((kg - total) * 1000) / 1000, total };
}

// ---------- records and series ----------
/** Ids of lifts that beat the previous best of their exercise (loaded: e1RM; bodyweight: best single set of reps). */
export function prMap(lifts) {
  const best = new Map(), prs = new Set();
  [...lifts].sort(byDate).forEach((l) => {
    const ws = workingSets(l);
    if (!ws.length) return;
    const loaded = !getExercise(l.ex)?.assisted && ws.some((s) => (Number(s.kg) || 0) > 0 && (Number(s.r) || 0) > 0);
    const v = loaded ? liftStats(l).e1rm : Math.max(0, ...ws.map((s) => Number(s.r) || 0));
    if (v <= 0) return;
    const k = (loaded ? "w:" : "b:") + l.ex, prev = best.get(k) || 0;
    if (prev > 0 && v > prev + 0.005) prs.add(l.id);
    if (v > prev) best.set(k, v);
  });
  return prs;
}

/** Best weight for each rep count 1..12 across all working sets ({ reps, kg, date }). */
export function repRecords(state, ex) {
  const out = [];
  const lifts = liftsFor(state, ex);
  for (let reps = 1; reps <= 12; reps++) {
    let best = null;
    lifts.forEach((l) => workingSets(l).forEach((s) => {
      if ((Number(s.r) || 0) >= reps && (Number(s.kg) || 0) > 0 && (!best || s.kg > best.kg)) best = { reps, kg: Number(s.kg), date: l.date };
    }));
    if (best) out.push(best);
  }
  return out;
}

/** Per-date series of an exercise: best e1RM and top weight, total volume, reps and sets. */
export function liftSeries(state, ex) {
  const byDay = new Map();
  liftsFor(state, ex).forEach((l) => {
    const st = liftStats(l);
    const cur = byDay.get(l.date) || { date: l.date, e1rm: 0, top: 0, volume: 0, reps: 0, sets: 0, bestReps: 0, bestSec: 0, secs: 0, min: 0, km: 0 };
    cur.e1rm = Math.max(cur.e1rm, st.e1rm); cur.top = Math.max(cur.top, st.top);
    cur.volume += st.volume; cur.reps += st.reps; cur.sets += st.sets;
    cur.bestReps = Math.max(cur.bestReps, st.bestReps); cur.bestSec = Math.max(cur.bestSec, st.bestSec);
    cur.secs += st.secs; cur.min = cur.secs / 60; cur.km += st.km;
    byDay.set(l.date, cur);
  });
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** The best e1RM ever logged for an exercise: { value, date } or null. */
export function bestE1rm(state, ex) {
  let best = null;
  liftSeries(state, ex).forEach((p) => { if (p.e1rm > 0 && (!best || p.e1rm > best.value)) best = { value: p.e1rm, date: p.date }; });
  return best;
}
