import test, { after } from "node:test";
import assert from "node:assert/strict";
import { migrate } from "../js/core/store.js";
import { setCustomExercises, exerciseOrStub } from "../js/core/library.js";
import { parseSlot, cycleWeek } from "../js/core/program.js";
import {
  e1rm, workingSets, liftStats, liftsFor, lastSession, restFor, suggest, warmupSets, platesFor, prMap, repRecords, liftSeries, bestE1rm
} from "../js/core/progression.js";

const TODAY = "2026-12-07";
setCustomExercises([
  { name: "Test pushup", pattern: "Horizontal push", equipment: "bodyweight", kind: "bodyweight", muscles: { primary: ["chest"] }, harder: "test-archer" },
  { name: "Test archer", pattern: "Horizontal push", equipment: "bodyweight", kind: "bodyweight", muscles: { primary: ["chest"] } },
  { name: "Test band row", pattern: "Horizontal pull", equipment: "band", kind: "band", muscles: { primary: ["back"] } },
  { name: "Test hold", pattern: "Core", equipment: "bodyweight", kind: "time", muscles: { primary: ["core"] } },
  { name: "Test press", pattern: "Horizontal push", equipment: "barbell", kind: "weight", increment: 2.5, muscles: { primary: ["chest"] } },
  { name: "Test curl", pattern: "Arms", equipment: "cable", kind: "weight", increment: 0, muscles: { primary: ["biceps"] } }
]);
after(() => setCustomExercises([]));

let n = 0;
const lift = (ex, date, sets, extra = {}) => ({ id: `l${++n}`, ex, date, ts: n, sets: sets.map(([kg, r, o]) => ({ kg, r, ...(o || {}) })), ...extra });
const mk = (lifts = [], settings = {}) => { const s = migrate({ lifts }, TODAY); Object.assign(s.settings.cycle, settings); return s; };
const slot = (o) => ({ ...parseSlot(o), follows: o.follows ?? true });
const wk = (s, d = TODAY) => cycleWeek(s.settings.cycle, d);

test("e1rm and liftStats", () => {
  assert.equal(e1rm(60, 6), 72);
  assert.equal(e1rm(60, 30), e1rm(60, 12));
  assert.equal(e1rm(0, 5), 0); assert.equal(e1rm(50, 0), 0);
  const l = lift("X", "2026-12-01", [[20, 10, { warmup: true }], [60, 8], [60, 6, { partials: 3 }], [0, 0, { sec: 30 }]]);
  assert.equal(workingSets(l).length, 3);
  const st = liftStats(l);
  assert.deepEqual([st.top, st.volume, st.reps, st.sets, st.secs, st.partials], [60, 840, 14, 3, 30, 3]);
  assert.ok(Math.abs(st.e1rm - 76) < 1e-9);
});

test("liftsFor / lastSession", () => {
  const s = mk([
    lift("Back squat", "2026-12-03", [[100, 5]]), lift("Back squat", "2026-12-01", [[90, 5]]),
    lift("Back squat", "2026-12-05", [[60, 8]], { deload: true }), lift("Bench press", "2026-12-02", [[50, 5]]),
    lift("Back squat", "2026-12-07", [[105, 5]])
  ]);
  assert.deepEqual(liftsFor(s, "Back squat").map((l) => l.date), ["2026-12-01", "2026-12-03", "2026-12-05", "2026-12-07"]);
  assert.equal(lastSession(s, "Back squat", "2026-12-07").date, "2026-12-05");
  assert.equal(lastSession(s, "Back squat", "2026-12-07", { skipDeload: true }).date, "2026-12-03");
  assert.equal(lastSession(s, "Back squat", "2026-12-07", { inclusive: true }).date, "2026-12-07");
  assert.equal(lastSession(s, "Back squat", "2026-12-01"), null);
  assert.equal(lastSession(s, "Nope", TODAY), null);
});

test("restFor", () => {
  const s = mk().settings;
  assert.equal(restFor({ rest: 30 }, exerciseOrStub("Back squat"), s), 30);
  assert.equal(restFor({ rest: null }, exerciseOrStub("Test press"), s), 150);
  assert.equal(restFor({ rest: null }, exerciseOrStub("Test curl"), s), s.rest.default);
  assert.equal(restFor({ rest: null }, exerciseOrStub("Test pushup"), s), 45);
  assert.equal(restFor({ rest: null }, { kind: "cardio", equipment: "machine", pattern: "Conditioning" }, s), 0);
});

test("suggest: new", () => {
  const s = mk();
  const p = suggest(s, slot({ ex: "Test press", sets: 3, reps: [8, 10] }), TODAY, wk(s));
  assert.equal(p.action, "new"); assert.equal(p.kg, null); assert.equal(p.targetReps, 10);
  assert.match(p.reason, /First time: pick a weight you could lift about 13 times/); // 10 + RIR 3 (Base week)
  assert.equal(p.display, "3 × 8–10 @ RIR 3");
  assert.equal(p.rir, 3); assert.equal(p.deload, false); assert.equal(p.last, null); assert.equal(p.rest, 150);
  const home = suggest(s, slot({ ex: "Test press", sets: 3, reps: [8, 10], follows: false }), TODAY, wk(s));
  assert.equal(home.rir, null); assert.equal(home.display, "3 × 8–10");
});

test("suggest: increase, repeat, reduce", () => {
  const sl = slot({ ex: "Test press", sets: 3, reps: [6, 8] });
  let s = mk([lift("Test press", "2026-12-01", [[60, 8], [60, 8], [60, 8]])]);
  let p = suggest(s, sl, TODAY, wk(s));
  assert.deepEqual([p.action, p.kg, p.targetReps, p.increment], ["increase", 62.5, 6, 2.5]);
  assert.equal(p.reason, "Hit 8 reps on every set last time → +2.5 kg");

  s = mk([lift("Test press", "2026-12-01", [[60, 8], [60, 7], [60, 7]])]);
  p = suggest(s, sl, TODAY, wk(s));
  assert.deepEqual([p.action, p.kg, p.targetReps], ["repeat", 60, 8]);
  assert.equal(p.reason, "Same weight; beat 8, 7, 7");

  // one miss is not enough to reduce, two sessions in a row is
  s = mk([lift("Test press", "2026-11-24", [[80, 6], [80, 6], [80, 5]]), lift("Test press", "2026-12-01", [[80, 6], [80, 5], [80, 5]])]);
  p = suggest(s, sl, TODAY, wk(s));
  assert.deepEqual([p.action, p.kg], ["reduce", 72.5]); // 72 -> 72.5
  s = mk([lift("Test press", "2026-11-24", [[80, 7], [80, 7], [80, 7]]), lift("Test press", "2026-12-01", [[80, 6], [80, 5], [80, 5]])]);
  assert.equal(suggest(s, sl, TODAY, wk(s)).action, "repeat");
  // partials and warm-ups are ignored
  s = mk([lift("Test press", "2026-12-01", [[20, 5, { warmup: true }], [60, 8, { partials: 4 }], [60, 8], [60, 8]])]);
  assert.equal(suggest(s, sl, TODAY, wk(s)).action, "increase");
  // zero increment on a weighted lift falls back to 2.5
  s = mk([lift("Test curl", "2026-12-01", [[10, 12], [10, 12]])]);
  p = suggest(s, slot({ ex: "Test curl", sets: 2, reps: 12 }), TODAY, wk(s));
  assert.deepEqual([p.action, p.kg, p.increment], ["increase", 12.5, 2.5]);
  // a session today is not "last time"
  s = mk([lift("Test press", TODAY, [[100, 8]])]);
  assert.equal(suggest(s, sl, TODAY, wk(s)).action, "new");
});

test("suggest: harder and bodyweight", () => {
  let s = mk([lift("Test pushup", "2026-12-01", [[0, 15], [0, 15], [0, 15]])]);
  let p = suggest(s, slot({ ex: "Test pushup", sets: 3, reps: [10, 15] }), TODAY, wk(s));
  assert.equal(p.action, "harder"); assert.equal(p.harder, "Test archer"); assert.equal(p.kg, null);
  assert.match(p.reason, /Test archer/);
  s = mk([lift("Test archer", "2026-12-01", [[0, 15], [0, 15]])]);
  p = suggest(s, slot({ ex: "Test archer", sets: 2, reps: [10, 15] }), TODAY, wk(s));
  assert.equal(p.action, "harder"); assert.equal(p.harder, null); assert.equal(p.targetReps, 16); assert.match(p.reason, /add a rep/);
  s = mk([lift("Test pushup", "2026-12-01", [[0, 12], [0, 10]])]);
  p = suggest(s, slot({ ex: "Test pushup", sets: 2, reps: [10, 15] }), TODAY, wk(s));
  assert.deepEqual([p.action, p.targetReps, p.kg], ["repeat", 11, null]);
  s = mk([lift("Test pushup", "2026-12-01", [[10, 10], [10, 10]])]); // weighted bodyweight keeps its kg
  p = suggest(s, slot({ ex: "Test pushup", sets: 2, reps: [8, 10] }), TODAY, wk(s));
  assert.equal(p.kg, 10);
  s = mk([lift("Test band row", "2026-12-01", [[0, 20]])]);
  assert.equal(suggest(s, slot({ ex: "Test band row", sets: 1, reps: [12, 20] }), TODAY, wk(s)).action, "harder");
});

test("suggest: time slots", () => {
  let s = mk([lift("Test hold", "2026-12-01", [[0, 0, { sec: 30 }], [0, 0, { sec: 30 }]])]);
  let p = suggest(s, slot({ ex: "Test hold", sets: 2, sec: [20, 30] }), TODAY, wk(s));
  assert.deepEqual([p.action, p.targetSec, p.targetReps], ["increase", 35, null]);
  s = mk([lift("Test hold", "2026-12-01", [[0, 0, { sec: 30 }], [0, 0, { sec: 25 }]])]);
  p = suggest(s, slot({ ex: "Test hold", sets: 2, sec: [20, 30] }), TODAY, wk(s));
  assert.deepEqual([p.action, p.targetSec], ["repeat", 26]);
  s = mk();
  p = suggest(s, slot({ ex: "Test hold", sets: 2, sec: [20, 30] }), TODAY, wk(s));
  assert.deepEqual([p.action, p.targetSec], ["new", 30]);
});

test("suggest: deload styles", () => {
  const base = [lift("Test press", "2026-12-01", [[80, 6], [80, 6], [80, 6], [80, 6]]), lift("Test press", "2026-12-03", [[40, 6]], { deload: true })];
  const sl = slot({ ex: "Test press", sets: 4, reps: [6, 8] });
  const deloadDay = "2027-01-04";
  for (const [style, sets, kg] of [["both", 2, 70], ["volume", 2, 80], ["intensity", 4, 70]]) {
    const s = mk(base, { style });
    const p = suggest(s, sl, deloadDay, wk(s, deloadDay));
    assert.deepEqual([p.action, p.deload, p.sets, p.kg, p.rir], ["deload", true, sets, kg, 4], style);
    assert.equal(p.display, `${sets} × 6–8 @ RIR 4`);
  }
  const s = mk(base);
  assert.equal(suggest(s, sl, deloadDay, wk(s, deloadDay)).reason, "Deload week: 2 sets at 90% · stop 4 reps short");
  assert.equal(suggest(mk(base, { style: "volume" }), sl, deloadDay, wk(mk(), deloadDay)).reason, "Deload week: 2 sets, same weight · stop 4 reps short");
  // non-following slots are untouched; time-based gym slots halve their sets; sets never below 1
  const home = suggest(s, { ...sl, follows: false }, deloadDay, wk(s, deloadDay));
  assert.deepEqual([home.action, home.sets, home.rir, home.deload], ["repeat", 4, null, false]);
  const tm = suggest(s, slot({ ex: "Test hold", sets: 8, sec: 30 }), deloadDay, wk(s, deloadDay));
  assert.deepEqual([tm.action, tm.sets], ["deload", 4]);
  assert.equal(suggest(s, slot({ ex: "Test press", sets: 1, reps: 5 }), deloadDay, wk(s, deloadDay)).sets, 1);
  // no history: deload with no weight
  assert.equal(suggest(s, slot({ ex: "Test curl", sets: 3, reps: 10 }), deloadDay, wk(s, deloadDay)).kg, null);
});

test("warmupSets", () => {
  assert.deepEqual(warmupSets(25), []);
  assert.deepEqual(warmupSets(100), [{ kg: 20, r: 10, warmup: true }, { kg: 40, r: 5, warmup: true }, { kg: 60, r: 3, warmup: true }, { kg: 80, r: 2, warmup: true }]);
  const w = warmupSets(40);
  assert.deepEqual(w.map((x) => x.kg), [20, 25, 32.5]);
  assert.ok(warmupSets(30).every((x, i, a) => x.kg < 30 && (i === 0 || x.kg > a[i - 1].kg)));
  assert.deepEqual(warmupSets(30).map((x) => x.kg), [20, 25]);
  assert.equal(warmupSets(60, { barKg: 15 })[0].kg, 15);
});

test("platesFor", () => {
  assert.deepEqual(platesFor(100), { perSide: [25, 15], remainder: 0, total: 100 });
  assert.deepEqual(platesFor(62.5), { perSide: [20, 1.25], remainder: 0, total: 62.5 });
  assert.deepEqual(platesFor(20).perSide, []);
  assert.deepEqual(platesFor(15).perSide, []);
  const odd = platesFor(61);
  assert.equal(odd.total, 60); assert.equal(odd.remainder, 1);
  assert.deepEqual(platesFor(60, 20, [10, 5]).perSide, [10, 10]);
});

test("prMap", () => {
  const s = mk([
    lift("A", "2026-11-01", [[60, 8]]),                       // first: never a PR
    lift("A", "2026-11-08", [[60, 8]]),                       // equal: no
    lift("A", "2026-11-15", [[62.5, 8]]),                     // PR
    lift("A", "2026-11-22", [[100, 12, { warmup: true }], [50, 8]]), // warm-up ignored: no
    lift("B", "2026-11-01", [[0, 10]]),
    lift("B", "2026-11-08", [[0, 12], [0, 8]]),               // bodyweight PR (max reps)
    lift("B", "2026-11-15", [[0, 12]]),                       // no
    lift("C", "2026-11-01", [[40, 5, { warmup: true }]]),
    lift("C", "2026-11-08", [[40, 5]])                        // first working session: no
  ]);
  const prs = prMap(s.lifts);
  const idsFor = (ex, date) => s.lifts.find((l) => l.ex === ex && l.date === date).id;
  assert.deepEqual([...prs].sort(), [idsFor("A", "2026-11-15"), idsFor("B", "2026-11-08")].sort());
  assert.equal(prMap([]).size, 0);
});

test("repRecords, liftSeries, bestE1rm", () => {
  const s = mk([
    lift("Back squat", "2026-11-01", [[100, 5], [60, 10, { warmup: true }]]),
    lift("Back squat", "2026-11-08", [[110, 3], [90, 8]]),
    lift("Back squat", "2026-11-08", [[80, 10]], { ts: 99 })
  ]);
  const rr = repRecords(s, "Back squat");
  assert.equal(rr.length, 10);
  assert.deepEqual(rr[0], { reps: 1, kg: 110, date: "2026-11-08" });
  assert.deepEqual(rr[3], { reps: 4, kg: 100, date: "2026-11-01" });
  assert.deepEqual(rr[5], { reps: 6, kg: 90, date: "2026-11-08" });
  assert.deepEqual(rr[9], { reps: 10, kg: 80, date: "2026-11-08" });
  const ser = liftSeries(s, "Back squat");
  assert.equal(ser.length, 2);
  assert.deepEqual([ser[1].date, ser[1].top, ser[1].sets, ser[1].reps, ser[1].volume], ["2026-11-08", 110, 3, 21, 330 + 720 + 800]);
  const best = bestE1rm(s, "Back squat");
  assert.equal(best.date, "2026-11-08"); assert.ok(Math.abs(best.value - 110 * 1.1) < 1e-9);
  assert.equal(bestE1rm(s, "Nothing"), null);
  assert.deepEqual(repRecords(s, "Nothing"), []);
});

test("suggest: increase needs the prescribed sets at the top weight; RIR and assistance", () => {
  const st = (sets, ex = "Back squat", extra = {}) => migrate({ lifts: [{ id: "x", ex, date: "2026-12-01", sets }], settings: extra }, "2026-12-07");
  const slot = { ex: "Back squat", sets: 3, reps: [6, 8], sec: null, follows: true };
  const wk = { enabled: true, deload: false, rir: 2 };
  // One heavy set at the top plus lighter back-off sets: not enough to add weight.
  let p = suggest(st([{ kg: 80, r: 8 }, { kg: 70, r: 8 }, { kg: 70, r: 8 }]), slot, "2026-12-08", wk);
  assert.notEqual(p.action, "increase");
  // All three sets at 8 with 4 reps in reserve against a target of 2: double jump.
  p = suggest(st([{ kg: 80, r: 8, rir: 4 }, { kg: 80, r: 8, rir: 4 }, { kg: 80, r: 8, rir: 5 }]), slot, "2026-12-08", wk);
  assert.equal(p.action, "increase");
  assert.equal(p.kg, 90);
  // Assisted pull-ups: progress removes assistance.
  const aslot = { ex: "Assisted pull-ups", sets: 3, reps: [6, 8], sec: null, follows: true };
  p = suggest(st([{ kg: 30, r: 8 }, { kg: 30, r: 8 }, { kg: 30, r: 8 }], "Assisted pull-ups"), aslot, "2026-12-08", wk);
  assert.equal(p.action, "increase");
  assert.ok(p.kg < 30);
});

test("liftSeries charts timed and cardio work too", () => {
  const s = migrate({ lifts: [
    { id: "p1", ex: "Plank", date: "2026-12-01", sets: [{ kg: 0, r: 0, sec: 30 }, { kg: 0, r: 0, sec: 40 }] },
    { id: "p2", ex: "Plank", date: "2026-12-03", sets: [{ kg: 0, r: 0, sec: 45 }] },
    { id: "w1", ex: "Treadmill walk", date: "2026-12-05", sets: [{ kg: 0, r: 0, sec: 1800, km: 3.2 }] },
    { id: "u1", ex: "Push-ups", date: "2026-12-05", sets: [{ kg: 0, r: 12 }, { kg: 0, r: 10 }] }
  ] }, TODAY);
  const plank = liftSeries(s, "Plank");
  assert.deepEqual(plank.map((p) => [p.bestSec, p.secs]), [[40, 70], [45, 45]]);
  const walk = liftSeries(s, "Treadmill walk")[0];
  assert.equal(walk.min, 30); assert.equal(walk.km, 3.2);
  const pu = liftSeries(s, "Push-ups")[0];
  assert.equal(pu.bestReps, 12); assert.equal(pu.reps, 22);
});
