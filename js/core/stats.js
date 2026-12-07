// Weekly summaries, muscle volume, body trends and deload signals. Pure; no DOM.

import { MUSCLES, exerciseOrStub } from "./library.js";
import { cycleWeek, dayStatus, dayTemplate, habitsFor, needs, getProgram } from "./program.js";
import { liftStats, prMap, workingSets } from "./progression.js";
import { shift, daysBetween, isNum, one, fmt, byDate } from "./util.js";

/** Generic weekly working-set guide per muscle. */
export const MUSCLE_GUIDE = { min: 6, target: 10, max: 20 };

/** Everything the weekly review shows for the week starting on weekStartStr. */
export function weekSummary(state, weekStartStr, todayStr) {
  const start = weekStartStr, end = shift(start, 6);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = shift(start, i);
    return { date, future: date > todayStr, status: dayStatus(state, date), template: dayTemplate(state, date), needs: needs(state, date), data: state.days[date] || {}, habits: habitsFor(state, date) };
  });
  const active = days.filter((d) => !d.future);
  const current = todayStr >= start && todayStr <= end;
  const doneDays = active.filter((d) => d.status === "done").length;
  const denomDays = current ? Math.max(active.length, 1) : 7;
  const pct = Math.max(0, Math.min(100, Math.round((doneDays / denomDays) * 100)));
  const planned = active.filter((d) => d.needs.session);
  const habits = {};
  active.forEach((d) => d.habits.forEach((h) => {
    const x = habits[h.id] || (habits[h.id] = { label: h.label, done: 0, planned: 0, total: 0 });
    x.planned++; if (h.done) x.done++; x.total += Number(h.count) || 0;
  }));

  const lifts = state.lifts.filter((l) => l.date >= start && l.date <= end).sort((a, b) => byDate(b, a));
  const volume = lifts.reduce((n, l) => n + liftStats(l).volume, 0);
  const prs = prMap(state.lifts);
  const prIds = lifts.filter((l) => prs.has(l.id)).map((l) => l.id);

  const kgs = state.body.filter((b) => isNum(b.kg)).sort(byDate);
  const latest = kgs.filter((b) => b.date >= start && b.date <= end).at(-1) || null;
  const prior = kgs.filter((b) => b.date < start).at(-1) || null;
  let value = "—", sub = "No weigh-in", change = null;
  if (latest) {
    if (prior) { change = latest.kg - prior.kg; value = `${change > 0 ? "+" : ""}${one(change)} kg`; sub = `${prior.kg} → ${latest.kg} kg`; }
    else { value = `${latest.kg} kg`; sub = `Latest weigh-in · ${fmt(latest.date)}`; }
  }
  return {
    start, end, week: cycleWeek(state.settings.cycle, start), days, doneDays, denomDays, pct,
    sessions: { done: planned.filter((d) => d.data.session).length, planned: planned.length },
    habits,
    lifting: {
      sessions: new Set(lifts.map((l) => l.date)).size, lifts: lifts.length, sets: lifts.reduce((n, l) => n + liftStats(l).sets, 0), volume,
      tonnage: volume >= 1000 ? `${(volume / 1000).toFixed(1)} t` : `${Math.round(volume)} kg`
    },
    prIds, prCount: prIds.length,
    weight: { value, sub, change, latest, prior }
  };
}

const zeroMuscles = () => Object.fromEntries(Object.keys(MUSCLES).map((m) => [m, 0]));
const addSets = (acc, ex, n) => {
  const m = exerciseOrStub(ex).muscles;
  m.primary.forEach((k) => { acc[k] += n; });
  m.secondary.forEach((k) => { acc[k] += n * 0.5; });
};

/** Weekly working sets per muscle between two dates (primary ×1, secondary ×0.5). */
export function muscleSets(state, startStr, endStr) {
  const acc = zeroMuscles();
  state.lifts.forEach((l) => { if (l.date >= startStr && l.date <= endStr) addSets(acc, l.ex, workingSets(l).length); });
  return acc;
}

/** Planned sets per muscle from the program (deload-reduced when `week` is a deload week). */
export function plannedMuscleSets(state, week = null) {
  const acc = zeroMuscles(), cycle = state.settings.cycle;
  getProgram(state).days.forEach((day) => day.exercises.forEach((slot) => {
    let n = slot.sets;
    if (week && week.deload && (slot.cycle ?? day.type === "gym")) {
      const cutSets = cycle.style === "volume" || cycle.style === "both";
      if (slot.sec && !slot.reps) n = Math.max(1, Math.round(n / 2));
      else if (cutSets) n = Math.max(1, Math.round((n * cycle.setsPct) / 100));
    }
    addSets(acc, slot.ex, n);
  }));
  return acc;
}

/** Numeric body readings for a metric ("kg", "waist", …), ascending by date. */
export function bodySeries(state, metric) {
  return state.body.filter((b) => isNum(b[metric])).sort(byDate).map((b) => ({ date: b.date, value: Number(b[metric]) }));
}

/** Trailing calendar-day moving average at each point. */
export function movingAverage(points, days = 7) {
  return points.map((p) => {
    const w = points.filter((q) => q.date <= p.date && daysBetween(q.date, p.date) < days);
    return { date: p.date, value: w.reduce((n, q) => n + q.value, 0) / w.length };
  });
}

/** Least-squares body-weight trend over the last `days` days, or null with too little data. */
export function weightTrend(state, todayStr, days = 28) {
  const from = shift(todayStr, -days);
  const pts = bodySeries(state, "kg").filter((p) => p.date >= from && p.date <= todayStr);
  if (pts.length < 2 || daysBetween(pts[0].date, pts.at(-1).date) < 7) return null;
  const xs = pts.map((p) => daysBetween(pts[0].date, p.date)), ys = pts.map((p) => p.value);
  const n = pts.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const recent = pts.filter((p) => daysBetween(p.date, todayStr) < 7);
  const avg7 = (recent.length ? recent : pts.slice(-1)).reduce((a, p) => a + p.value, 0) / (recent.length || 1);
  return { perWeek: slope * 7, pctPerWeek: ((slope * 7) / my) * 100, n, from: pts[0].date, to: pts.at(-1).date, latest: pts.at(-1).value, avg7 };
}

/** Estimated time to reach settings.goalKg at the current trend, or null. */
export function goalEta(state, todayStr) {
  const goalKg = state.settings.goalKg, t = isNum(goalKg) ? weightTrend(state, todayStr) : null;
  if (!t) return null;
  const remaining = goalKg - t.latest;
  if (Math.abs(remaining) < 0.05) return { goalKg, remaining, weeks: 0, date: todayStr };
  if (!t.perWeek || remaining * t.perWeek <= 0) return null;
  const weeks = remaining / t.perWeek;
  if (weeks > 520) return null;
  return { goalKg, remaining, weeks, date: shift(todayStr, Math.round(weeks * 7)) };
}

/** Whether a deload looks due, with plain-English reasons. Never during a deload week. */
export function deloadSignals(state, todayStr) {
  const cycle = state.settings.cycle, reasons = [], wk = cycleWeek(cycle, todayStr);
  // Not during a deload, nor when one is already due next week.
  if (wk.deload || (wk.enabled && wk.weeksToDeload === 1)) return { suggest: false, reasons };
  // Early in a block effort is deliberately lower (higher RIR), so a dip there is expected.
  const earlyBlock = wk.enabled && !wk.beforeStart && wk.week <= 2;

  // (a) strength dipping: e1RM of the last two non-deload sessions below the best of the three before.
  const since = shift(todayStr, -21), dipping = [];
  [...new Set(state.lifts.map((l) => l.ex))].forEach((ex) => {
    const s = state.lifts.filter((l) => l.ex === ex && !l.deload && l.date <= todayStr).sort(byDate).map((l) => ({ date: l.date, v: liftStats(l).e1rm })).filter((x) => x.v > 0);
    if (s.length < 5) return;
    const [a, b] = s.slice(-2), best = Math.max(...s.slice(-5, -2).map((x) => x.v));
    if (a.date >= since && b.date >= since && a.v < best && b.v < best) dipping.push(ex);
  });
  if (dipping.length >= 2 && !earlyBlock) reasons.push(`Strength has dipped on ${dipping.length} exercises (${dipping.slice(0, 3).join(", ")}) for two sessions in a row.`);

  // (b) readiness: each field 1 = poor … 3 = good; low average over the last 5 check-ins.
  const checks = Object.values(state.days).filter((d) => d.readiness && d.date <= todayStr).sort((x, y) => x.date.localeCompare(y.date)).slice(-5)
    .map((d) => { const v = ["sleep", "energy", "soreness"].map((k) => Number(d.readiness[k])).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; })
    .filter((v) => v != null);
  if (checks.length >= 3 && checks.reduce((a, b) => a + b, 0) / checks.length <= 1.7) reasons.push("Sleep, energy and soreness check-ins have been poor lately.");

  // (c) no block set up: long stretch of lifting without a deload.
  if (!cycle.enabled && state.lifts.length) {
    const sorted = [...state.lifts].filter((l) => l.date <= todayStr).sort(byDate);
    const ref = sorted.filter((l) => l.deload).at(-1)?.date ?? sorted[0]?.date;
    if (ref && daysBetween(ref, todayStr) >= 56) reasons.push(`${Math.floor(daysBetween(ref, todayStr) / 7)} weeks of lifting without a deload.`);
  }
  return { suggest: reasons.length > 0, reasons };
}
