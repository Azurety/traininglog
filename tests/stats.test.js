import test, { after } from "node:test";
import assert from "node:assert/strict";
import { migrate } from "../js/core/store.js";
import { setCustomExercises, MUSCLES } from "../js/core/library.js";
import { cycleWeek } from "../js/core/program.js";
import {
  weekSummary, MUSCLE_GUIDE, muscleSets, plannedMuscleSets, bodySeries, movingAverage, weightTrend, goalEta, deloadSignals
} from "../js/core/stats.js";

const TODAY = "2026-12-07";
setCustomExercises([
  { name: "Stat press", pattern: "Horizontal push", equipment: "barbell", kind: "weight", muscles: { primary: ["chest"], secondary: ["triceps", "shoulders"] } },
  { name: "Stat row", pattern: "Horizontal pull", equipment: "cable", kind: "weight", muscles: { primary: ["back"], secondary: ["biceps"] } }
]);
after(() => setCustomExercises([]));

let n = 0;
const lift = (ex, date, sets, extra = {}) => ({ id: `s${++n}`, ex, date, ts: n, sets: sets.map(([kg, r, o]) => ({ kg, r, ...(o || {}) })), ...extra });
const mk = (raw = {}) => migrate(raw, TODAY);
const bodyOn = (date, kg) => ({ date, kg });

test("MUSCLE_GUIDE", () => assert.deepEqual(MUSCLE_GUIDE, { min: 6, target: 10, max: 20 }));

test("weekSummary: past week", () => {
  const s = mk({
    days: {
      "2026-11-30": { walk: true, walkCount: 25, rope: true, ropeCount: 500, session: true },
      "2026-12-01": { rope: true },
      "2026-12-06": { rope: true }
    },
    lifts: [
      lift("Stat press", "2026-11-30", [[100, 5], [60, 5, { warmup: true }]]),
      lift("Stat press", "2026-12-02", [[100, 6]]),
      lift("Stat press", "2026-11-23", [[100, 5]])
    ],
    body: [bodyOn("2026-11-25", 80), bodyOn("2026-12-03", 79.2)]
  });
  const w = weekSummary(s, "2026-11-30", TODAY);
  assert.equal(w.start, "2026-11-30"); assert.equal(w.end, "2026-12-06");
  assert.equal(w.days.length, 7); assert.ok(w.days.every((d) => !d.future));
  assert.equal(w.denomDays, 7);
  assert.equal(w.week.beforeStart, true); // the block starts 12-07
  assert.equal(w.doneDays, 2); // Mon (all) + Sun (rope only)
  assert.equal(w.pct, Math.round((2 / 7) * 100));
  assert.deepEqual(w.sessions, { done: 1, planned: 6 });
  assert.deepEqual([w.habits.walk.done, w.habits.walk.planned, w.habits.walk.total], [1, 5, 25]);
  assert.deepEqual([w.habits.rope.done, w.habits.rope.planned, w.habits.rope.total], [3, 7, 500]);
  assert.deepEqual([w.lifting.sessions, w.lifting.lifts, w.lifting.sets, w.lifting.volume, w.lifting.tonnage], [2, 2, 2, 1100, "1.1 t"]);
  assert.equal(w.prCount, 1); assert.deepEqual(w.prIds, [s.lifts[1].id]);
  assert.equal(w.weight.latest.kg, 79.2); assert.equal(w.weight.prior.kg, 80);
  assert.ok(Math.abs(w.weight.change + 0.8) < 1e-9); assert.equal(w.weight.value, "-0.8 kg"); assert.equal(w.weight.sub, "80 → 79.2 kg");
  assert.equal(w.days[0].template.type, "home");
  assert.equal(w.days[0].habits.length, 2);
});

test("weekSummary: current week and empty week", () => {
  const s = mk({ days: { [TODAY]: { walk: true, rope: true, session: true } } });
  const w = weekSummary(s, TODAY, "2026-12-09");
  assert.equal(w.denomDays, 3); assert.equal(w.doneDays, 1); assert.equal(w.pct, 33);
  assert.deepEqual(w.days.map((d) => d.future), [false, false, false, true, true, true, true]);
  assert.deepEqual(w.sessions, { done: 1, planned: 3 });
  assert.equal(w.week.week, 1);
  assert.equal(w.lifting.tonnage, "0 kg"); assert.equal(w.weight.value, "—"); assert.equal(w.weight.latest, null);
  const first = mk({ body: [bodyOn("2026-12-08", 81)] });
  assert.equal(weekSummary(first, TODAY, "2026-12-09").weight.value, "81 kg");
});

test("muscleSets weighting", () => {
  const s = mk({ lifts: [
    lift("Stat press", "2026-12-01", [[100, 5], [100, 5], [60, 5, { warmup: true }]]),
    lift("Stat row", "2026-12-02", [[50, 10]]),
    lift("Stat press", "2026-12-20", [[100, 5]]),
    lift("Unknown thing", "2026-12-02", [[10, 10]])
  ] });
  const m = muscleSets(s, "2026-11-30", "2026-12-06");
  assert.deepEqual(Object.keys(m), Object.keys(MUSCLES));
  assert.equal(m.chest, 2); assert.equal(m.triceps, 1); assert.equal(m.shoulders, 1);
  assert.equal(m.back, 1); assert.equal(m.biceps, 0.5); assert.equal(m.quads, 0);
});

test("plannedMuscleSets with and without deload", () => {
  const gym = { name: "G", type: "gym", exercises: [{ ex: "Stat press", sets: 4, reps: 8 }, { ex: "Stat row", sets: 3, reps: 8, cycle: false }] };
  const home = { name: "H", type: "home", exercises: [{ ex: "Stat press", sets: 2, reps: 8 }] };
  const rest = { name: "R", type: "rest", exercises: [] };
  const s = mk({ program: { name: "p", days: [rest, gym, home, rest, rest, rest, rest] } });
  const normal = plannedMuscleSets(s);
  assert.equal(normal.chest, 6); assert.equal(normal.back, 3); assert.equal(normal.triceps, 3);
  const deloadWeek = cycleWeek(s.settings.cycle, "2027-01-04");
  const d = plannedMuscleSets(s, deloadWeek); // gym press 4 -> 2; row ignores the block; home unchanged
  assert.equal(d.chest, 4); assert.equal(d.back, 3);
  assert.equal(plannedMuscleSets(s, cycleWeek(s.settings.cycle, TODAY)).chest, 6);
  assert.equal(Object.keys(normal).length, Object.keys(MUSCLES).length);
});

test("bodySeries and movingAverage", () => {
  const s = mk({ body: [{ date: "2026-12-03", kg: 80, waist: 90 }, { date: "2026-12-01", kg: 82 }, { date: "2026-12-05", waist: 89 }] });
  assert.deepEqual(bodySeries(s, "kg"), [{ date: "2026-12-01", value: 82 }, { date: "2026-12-03", value: 80 }]);
  assert.deepEqual(bodySeries(s, "waist").map((p) => p.value), [90, 89]);
  assert.deepEqual(bodySeries(s, "fat"), []);
  const pts = [{ date: "2026-12-01", value: 10 }, { date: "2026-12-02", value: 20 }, { date: "2026-12-10", value: 30 }];
  assert.deepEqual(movingAverage(pts).map((p) => p.value), [10, 15, 30]);
  assert.deepEqual(movingAverage(pts, 10).map((p) => p.value), [10, 15, 20]);
  assert.deepEqual(movingAverage([]), []);
});

test("weightTrend and goalEta", () => {
  const body = [bodyOn("2026-11-30", 80), bodyOn("2026-12-07", 79.3), bodyOn("2026-12-14", 78.6)];
  const s = mk({ body });
  const t = weightTrend(s, "2026-12-14");
  assert.ok(Math.abs(t.perWeek + 0.7) < 1e-9);
  assert.ok(t.pctPerWeek < 0 && Math.abs(t.pctPerWeek + (0.7 / 79.3) * 100) < 1e-9);
  assert.deepEqual([t.n, t.from, t.to, t.latest], [3, "2026-11-30", "2026-12-14", 78.6]);
  assert.ok(Math.abs(t.avg7 - 78.95) < 1e-9 || t.avg7 > 78); // points within the last 7 days
  assert.equal(weightTrend(mk({ body: [bodyOn("2026-12-10", 80), bodyOn("2026-12-14", 79)] }), "2026-12-14"), null); // < 7 days
  assert.equal(weightTrend(mk({ body: [bodyOn("2026-12-14", 80)] }), "2026-12-14"), null);
  assert.equal(weightTrend(mk({ body }), "2027-03-01"), null); // outside the window

  assert.equal(goalEta(s, "2026-12-14"), null); // no goal
  s.settings.goalKg = 77.2;
  const e = goalEta(s, "2026-12-14");
  assert.ok(Math.abs(e.remaining + 1.4) < 1e-9); assert.ok(Math.abs(e.weeks - 2) < 1e-9); assert.equal(e.date, "2026-12-28");
  s.settings.goalKg = 85; // wrong direction
  assert.equal(goalEta(s, "2026-12-14"), null);
});

test("deloadSignals", () => {
  const dip = (ex) => [100, 100, 100, 90, 90].map((kg, i) => lift(ex, ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"][i], [[kg, 5]]));
  const calm = mk();
  assert.deepEqual(deloadSignals(calm, TODAY), { suggest: false, reasons: [] });

  // Mid-block (week 3 of 5): a dip on two lifts suggests a deload.
  const midBlock = { cycle: { starts: ["2026-11-23"] } };
  const a = mk({ lifts: [...dip("Stat press"), ...dip("Stat row")], settings: midBlock });
  const ra = deloadSignals(a, TODAY);
  // Week 1 of a block: lower numbers are expected (higher RIR), so no suggestion.
  assert.equal(deloadSignals(mk({ lifts: [...dip("Stat press"), ...dip("Stat row")] }), TODAY).suggest, false);
  // Deload already due next week: no suggestion.
  assert.equal(deloadSignals(mk({ lifts: [...dip("Stat press"), ...dip("Stat row")], settings: { cycle: { starts: ["2026-11-16"] } } }), TODAY).suggest, false);
  assert.equal(ra.suggest, true); assert.equal(ra.reasons.length, 1); assert.match(ra.reasons[0], /2 exercises/);
  assert.equal(deloadSignals(mk({ lifts: dip("Stat press") }), TODAY).suggest, false); // only one exercise
  const recovering = mk({ settings: midBlock, lifts: [...dip("Stat press"), ...dip("Stat row")].map((l) => (l.date === "2026-11-30" ? { ...l, sets: [{ kg: 120, r: 5 }] } : l)) });
  assert.equal(deloadSignals(recovering, TODAY).suggest, false);
  const deloaded = mk({ settings: midBlock, lifts: [...dip("Stat press"), ...dip("Stat row")].map((l) => (l.date >= "2026-11-23" ? { ...l, deload: true } : l)) });
  assert.equal(deloadSignals(deloaded, TODAY).suggest, false); // deload sessions don't count

  const days = {};
  ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"].forEach((d) => { days[d] = { readiness: { sleep: 1, energy: 1, soreness: 2 } }; });
  const b = mk({ days });
  const rb = deloadSignals(b, TODAY);
  assert.equal(rb.suggest, true); assert.match(rb.reasons[0], /check-ins/);
  Object.values(days).forEach((d) => { d.readiness = { sleep: 3, energy: 3, soreness: 2 }; });
  assert.equal(deloadSignals(mk({ days }), TODAY).suggest, false);

  const c = mk({ lifts: [lift("Stat press", "2026-09-01", [[50, 5]])] });
  c.settings.cycle.enabled = false;
  const rc = deloadSignals(c, TODAY);
  assert.equal(rc.suggest, true); assert.match(rc.reasons[0], /weeks of lifting/);
  c.lifts.push(lift("Stat press", "2026-11-23", [[50, 5]], { deload: true }));
  assert.equal(deloadSignals(c, TODAY).suggest, false);

  const inDeload = mk({ days }); // deload week never suggests
  Object.values(inDeload.days).forEach((d) => { d.readiness = { sleep: 1, energy: 1, soreness: 1 }; });
  assert.equal(deloadSignals(inDeload, "2027-01-04").suggest, false);
});
