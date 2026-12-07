import test from "node:test";
import assert from "node:assert/strict";
import { migrate } from "../js/core/store.js";
import {
  DAY_TYPES, parseSlot, getProgram, dayTemplate, habitsFor, needs, dayStatus, streak, cycleWeek, blockWeeks,
  deloadNow, postponeDeload, startBlock, clearOverride, slotsFor, formatSlot
} from "../js/core/program.js";
import { DEFAULT_PROGRAM } from "../data/plan.js";

const TODAY = "2026-12-07"; // Monday
const mk = (raw = {}) => migrate(raw, TODAY);
const cyc = (o = {}) => ({ ...mk().settings.cycle, ...o });

test("DAY_TYPES", () => assert.deepEqual(DAY_TYPES, { gym: "Gym", home: "Home", cardio: "Cardio", rest: "Rest" }));

test("parseSlot: new-style slots", () => {
  const p = parseSlot({ ex: "Back squat", sets: 4, reps: [6, 8], rest: 150, alts: ["Goblet squat"] });
  assert.deepEqual(p.reps, [6, 8]); assert.equal(p.sec, null); assert.equal(p.rest, 150); assert.deepEqual(p.alts, ["Goblet squat"]);
  assert.deepEqual(parseSlot({ ex: "X", sets: 3, reps: 10 }).reps, [10, 10]);
  assert.deepEqual(parseSlot({ ex: "X", sets: 2, sec: 30, perSide: true }).sec, [30, 30]);
  assert.equal(parseSlot({ ex: "X", sets: 0 }).sets, 1);
  assert.equal(parseSlot({ ex: "X", sets: 2, cycle: false }).cycle, false);
});

test("parseSlot: legacy strings", () => {
  const a = parseSlot({ name: "Squat", sets: 3, reps: "6–8" });
  assert.equal(a.ex, "Squat"); assert.deepEqual(a.reps, [6, 8]);
  assert.deepEqual(parseSlot({ name: "S", sets: 3, reps: "6-8" }).reps, [6, 8]);
  const b = parseSlot({ name: "S", sets: 3, reps: "12–15, slow" });
  assert.deepEqual(b.reps, [12, 15]); assert.equal(b.note, "slow");
  const c = parseSlot({ name: "S", sets: 3, reps: "10 each side" });
  assert.deepEqual(c.reps, [10, 10]); assert.equal(c.perSide, true); assert.equal(c.note, "");
  const d = parseSlot({ name: "S", sets: 3, reps: "20–30 s each side" });
  assert.deepEqual(d.sec, [20, 30]); assert.equal(d.reps, null); assert.equal(d.perSide, true);
  const e = parseSlot({ name: "S", sets: 8, reps: "30 s hard / 60 s easy", timed: true });
  assert.deepEqual(e.sec, [30, 30]); assert.equal(e.note, "hard / 60 s easy");
  const f = parseSlot({ name: "S", sets: 2, reps: "10 steps each way" });
  assert.deepEqual(f.reps, [10, 10]); assert.equal(f.perSide, true); assert.equal(f.note, "steps");
  assert.deepEqual(parseSlot({ name: "S", sets: 1, reps: "30 sec per side" }).sec, [30, 30]);
});

test("getProgram: defaults, normalization, no mutation", () => {
  const before = JSON.stringify(DEFAULT_PROGRAM);
  const p = getProgram(mk());
  assert.equal(p.days.length, 7);
  assert.equal(p.days[3].type, "gym");
  assert.deepEqual(p.days[3].exercises[0].reps, [6, 8]);
  assert.equal(p.habits.length, 2);
  p.days[3].exercises.pop(); p.habits.pop();
  assert.equal(JSON.stringify(DEFAULT_PROGRAM), before);
  const custom = mk({ program: { name: "x", days: Array.from({ length: 7 }, (_, i) => (i === 1 ? { name: "A", exercises: [{ name: "Plank", sets: 2, reps: "30 s" }] } : { name: "R" })) } });
  const q = getProgram(custom);
  assert.equal(q.days[1].type, "home"); assert.equal(q.days[0].type, "rest");
  assert.deepEqual(q.habits, []); assert.deepEqual(q.extras, []);
  assert.deepEqual(q.days[1].exercises[0].sec, [30, 30]);
  assert.equal(dayTemplate(custom, "2026-12-07").name, "A");
});

test("habitsFor / needs", () => {
  const s = mk({ days: { [TODAY]: { walk: true, walkCount: 25 } } });
  const h = habitsFor(s, TODAY);
  assert.deepEqual(h.map((x) => x.id), ["walk", "rope"]);
  assert.equal(h[0].done, true); assert.equal(h[0].count, 25); assert.equal(h[1].done, false); assert.equal(h[1].count, null);
  assert.deepEqual(habitsFor(s, "2026-12-06").map((x) => x.id), ["rope"]); // Sunday
  assert.deepEqual(needs(s, "2026-12-06"), { habits: ["rope"], session: false });
  assert.deepEqual(needs(s, TODAY), { habits: ["walk", "rope"], session: true });
});

test("dayStatus and streak", () => {
  const s = mk({ days: {
    "2026-12-06": { rope: true },                                  // Sun: only rope required
    "2026-12-05": { rope: true, session: true },                   // Sat: cardio day needs session
    "2026-12-04": { walk: true, rope: true, session: true },       // Fri
    "2026-12-03": { walk: true, rope: true },                      // Thu: session missing
    [TODAY]: { walk: true }
  } });
  assert.equal(dayStatus(s, "2026-12-06"), "done");
  assert.equal(dayStatus(s, "2026-12-03"), "part");
  assert.equal(dayStatus(s, TODAY), "part");
  assert.equal(dayStatus(s, "2026-12-01"), "none");
  assert.equal(streak(s, TODAY), 3); // today not done: Sun, Sat, Fri
  s.days[TODAY] = { date: TODAY, walk: true, rope: true, session: true };
  assert.equal(streak(s, TODAY), 4);
  const nothing = mk({ program: { name: "p", days: Array.from({ length: 7 }, () => ({ name: "R", type: "rest" })) } });
  assert.equal(dayStatus(nothing, TODAY), "done");
  assert.ok(streak(nothing, TODAY) > 100);
});

test("cycleWeek: block, week, rir, labels", () => {
  const c = cyc();
  const w = (d) => cycleWeek(c, d);
  assert.deepEqual([w("2026-12-07").week, w("2026-12-07").rir, w("2026-12-07").label], [1, 3, "Base"]);
  assert.deepEqual([w("2026-12-14").rir, w("2026-12-14").label], [2, "Build"]);
  assert.deepEqual([w("2026-12-21").rir, w("2026-12-21").label], [2, "Build"]);
  assert.deepEqual([w("2026-12-28").rir, w("2026-12-28").label], [1, "Push"]);
  const d = w("2027-01-04");
  assert.deepEqual([d.deload, d.rir, d.label, d.week, d.block, d.length], [true, 4, "Deload", 5, 1, 5]);
  assert.equal(w("2027-01-10").weekStart, "2027-01-04"); // Sunday belongs to the Monday before
  assert.equal(w("2027-01-11").week, 1); // wraps into the next block
  assert.equal(w("2026-12-09").weeksToDeload, 4);
  assert.equal(w("2026-12-09").nextDeload, "2027-01-04");
  assert.equal(w("2027-01-04").weeksToDeload, 0);
  assert.equal(w("2027-01-11").nextDeload, "2027-02-08");
  assert.equal(w("2026-12-09").forced, false);
});

test("cycleWeek: multiple blocks, short blocks, custom rir", () => {
  const c = cyc({ starts: ["2026-12-07", "2027-01-11"] });
  assert.equal(cycleWeek(c, "2027-01-11").block, 2);
  assert.equal(cycleWeek(c, "2027-01-11").week, 1);
  assert.equal(cycleWeek(c, "2027-01-10").block, 1);
  assert.equal(cycleWeek(cyc({ length: 2 }), "2026-12-07").rir, 2); // one training week
  assert.equal(cycleWeek(cyc({ length: 2 }), "2026-12-14").deload, true);
  const custom = cyc({ length: 4, rir: [3, 1] });
  assert.deepEqual([0, 1, 2].map((i) => cycleWeek(custom, `2026-12-${7 + 7 * i}`).rir), [3, 1, 1]);
  assert.equal(cycleWeek(cyc({ deloadRir: 5 }), "2027-01-04").rir, 5);
});

test("cycleWeek: overrides, disabled, before start", () => {
  const c = cyc({ overrides: { "2026-12-14": "deload", "2027-01-04": "train" } });
  const a = cycleWeek(c, "2026-12-16");
  assert.deepEqual([a.deload, a.forced, a.rir, a.label], [true, true, 4, "Deload"]);
  const b = cycleWeek(c, "2027-01-04");
  assert.deepEqual([b.deload, b.forced], [false, true]);
  assert.ok(b.rir <= 1);
  assert.equal(cycleWeek(c, "2026-12-07").nextDeload, "2026-12-14");
  assert.deepEqual(cycleWeek(cyc({ enabled: false }), "2026-12-09"), { enabled: false, deload: false, rir: null, label: "", weekStart: "2026-12-07", forced: false, block: 0, week: 0, length: 5, nextDeload: null, weeksToDeload: null });
  const pre = cycleWeek(cyc(), "2026-11-25");
  assert.deepEqual([pre.enabled, pre.beforeStart, pre.deload, pre.rir, pre.label, pre.block, pre.week], [true, true, false, null, "", 0, 0]);
  assert.equal(pre.nextDeload, "2027-01-04");
  assert.equal(pre.weeksToDeload, 6);
});

test("blockWeeks", () => {
  const ws = blockWeeks(cyc(), "2026-12-17");
  assert.equal(ws.length, 5);
  assert.deepEqual(ws.map((x) => x.week), [1, 2, 3, 4, 5]);
  assert.deepEqual(ws.map((x) => x.current), [false, true, false, false, false]);
  assert.equal(ws[4].deload, true); assert.equal(ws[0].weekStart, "2026-12-07");
  assert.equal(blockWeeks(cyc(), "2027-01-13")[0].weekStart, "2027-01-11"); // wrapped block
  assert.equal(blockWeeks(cyc(), "2026-11-01")[0].weekStart, "2026-12-07"); // before start -> first block
  assert.deepEqual(blockWeeks(cyc({ enabled: false }), TODAY), []);
});

test("cycle actions", () => {
  const c = cyc();
  const frozen = JSON.stringify(c);
  const dn = deloadNow(c, "2026-12-09");
  assert.equal(JSON.stringify(c), frozen);
  assert.equal(cycleWeek(dn, "2026-12-09").deload, true);
  assert.equal(cycleWeek(dn, "2026-12-14").week, 1);
  assert.equal(cycleWeek(dn, "2026-12-14").block, 2);
  assert.equal(cycleWeek(dn, "2026-12-14").deload, false);

  const pp = postponeDeload(c, "2027-01-04"); // on the natural deload week
  assert.equal(cycleWeek(pp, "2027-01-04").deload, false);
  assert.equal(cycleWeek(pp, "2027-01-11").deload, true);
  assert.equal(cycleWeek(pp, "2027-01-18").week, 1);
  assert.equal(cycleWeek(pp, "2027-01-18").block, 2);
  const pp2 = postponeDeload(c, "2026-12-28"); // mid block: next week is the natural deload
  assert.equal(cycleWeek(pp2, "2027-01-04").deload, true);
  assert.equal(cycleWeek(pp2, "2027-01-11").week, 1);

  const sb = startBlock(cyc({ starts: ["2026-12-07", "2027-02-01"], overrides: { "2027-01-04": "deload", "2026-12-07": "deload" } }), "2026-12-23");
  assert.deepEqual(sb.starts, ["2026-12-07", "2026-12-21"]);
  assert.deepEqual(sb.overrides, { "2026-12-07": "deload" }); // only later overrides are dropped
  assert.equal(cycleWeek(sb, "2026-12-21").week, 1);
  assert.equal(cycleWeek(sb, "2026-12-21").block, 2);
  assert.deepEqual(startBlock(c, "2026-12-09").starts, ["2026-12-07"]);

  const cleared = clearOverride(deloadNow(c, "2026-12-09"), "2026-12-07");
  assert.deepEqual(cleared.overrides, {});
  assert.equal(cycleWeek(cleared, "2026-12-09").deload, false);
});

test("slotsFor: rotate, swaps, added, follows", () => {
  const day = (type, exercises) => ({ name: type, type, exercises });
  const program = { name: "t", days: [day("rest", []), day("home", [{ ex: "Plank", sets: 2, sec: 30 }]), day("gym", [
    { ex: "Back squat", sets: 3, reps: [6, 8], rotate: ["Back squat", "Front squat"] },
    { ex: "Bench press", sets: 3, reps: 8 },
    { ex: "Lat pulldown", sets: 3, reps: 10, cycle: false }
  ]), day("rest", []), day("rest", []), day("rest", []), day("rest", [])] };
  const s = mk({ program, days: { "2026-12-08": { swaps: { "Bench press": "Dumbbell bench press" }, added: [{ ex: "Plank", sets: 2, sec: 30 }, { ex: "Push-ups", sets: 1, reps: 10, cycle: true }] } } });
  s.settings.cycle.starts = ["2026-12-07", "2026-12-14"];
  const w1 = slotsFor(s, "2026-12-08");
  assert.equal(w1.length, 5);
  assert.deepEqual(w1.map((x) => x.ex), ["Back squat", "Dumbbell bench press", "Lat pulldown", "Plank", "Push-ups"]);
  assert.deepEqual(w1.map((x) => x.planned), ["Back squat", "Bench press", "Lat pulldown", "Plank", "Push-ups"]);
  assert.deepEqual(w1.map((x) => x.swapped), [false, true, false, false, false]);
  assert.deepEqual(w1.map((x) => x.added), [false, false, false, true, true]);
  assert.deepEqual(w1.map((x) => x.follows), [true, true, false, false, true]);
  assert.deepEqual(w1.map((x) => x.index), [0, 1, 2, 3, 4]);
  const w2 = slotsFor(s, "2026-12-15"); // block 2 -> rotate[1]
  assert.equal(w2[0].ex, "Front squat"); assert.equal(w2[0].planned, "Back squat");
  s.settings.cycle.enabled = false;
  assert.equal(slotsFor(s, "2026-12-15")[0].ex, "Back squat");
  assert.equal(slotsFor(s, "2026-12-15")[0].follows, true);
  assert.equal(slotsFor(s, "2026-12-07").length, 1);
  assert.equal(slotsFor(s, "2026-12-07")[0].follows, false); // home day
});

test("formatSlot", () => {
  const f = (s, o) => formatSlot(parseSlot(s), o);
  assert.equal(f({ ex: "x", sets: 4, reps: [6, 8] }, { rir: 2 }), "4 × 6–8 @ RIR 2");
  assert.equal(f({ ex: "x", sets: 3, reps: 10, perSide: true }), "3 × 10 each side");
  assert.equal(f({ ex: "x", sets: 3, sec: [20, 30], perSide: true }), "3 × 20–30 s each side");
  assert.equal(f({ ex: "x", sets: 8, sec: 30 }), "8 × 30 s");
  assert.equal(f({ ex: "x", sets: 3, reps: [12, 15], note: "slow" }), "3 × 12–15 · slow");
  assert.equal(f({ ex: "x", sets: 4, reps: 8 }, { sets: 2, rir: 4 }), "2 × 8 @ RIR 4");
  assert.equal(f({ ex: "x", sets: 1, sec: 90 }), "1 × 1:30");
  assert.equal(f({ ex: "x", sets: 2 }), "2 sets");
});

test("block number advances as blocks repeat without new starts", () => {
  const c = cyc();
  assert.equal(cycleWeek(c, "2027-01-04").block, 1); // deload week ends block 1
  assert.equal(cycleWeek(c, "2027-01-11").block, 2);
  assert.equal(cycleWeek(c, "2027-02-15").block, 3);
  const pp = postponeDeload(c, "2027-01-04"); // a postponed deload stays in block 1
  assert.equal(cycleWeek(pp, "2027-01-11").block, 1);
  assert.equal(cycleWeek(pp, "2027-01-18").block, 2);
});
