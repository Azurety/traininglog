import test from "node:test";
import assert from "node:assert/strict";
import {
  KEY, DRAFT_KEY, PRE_V2_BACKUP_KEY, CORRUPT_KEY, VERSION, defaultSettings, emptyState, migrate, mergeBackup, createStore, memoryStorage, cleanSet
} from "../js/core/store.js";

const TODAY = "2026-12-07";
const mkStore = (init) => { const storage = memoryStorage(init); return { storage, store: createStore({ storage, today: () => TODAY }) }; };

test("defaults", () => {
  const s = emptyState(TODAY);
  assert.equal(s.version, VERSION);
  assert.deepEqual(s.settings.cycle.starts, ["2026-12-07"]);
  assert.equal(defaultSettings("2026-12-09").cycle.starts[0], "2026-12-07"); // snapped to Monday
  assert.equal(s.program, null);
});

test("migrate v1: string numbers, bad dates, duplicate ids", () => {
  const raw = {
    days: { "2026-12-01": { rope: true }, "bad": { rope: true }, "2026-13-45": { walk: true } },
    lifts: [
      { id: "a", ex: "Back squat", date: "2026-12-01", sets: [{ kg: "60", r: "8" }, { kg: "x", r: 5 }, null, { kg: -5, r: 3 }] },
      { id: "a", ex: "Duplicate", date: "2026-12-01", sets: [{ kg: 1, r: 1 }] },
      { id: "b", ex: "Bad date", date: "12/01/2026", sets: [{ kg: 1, r: 1 }] },
      { id: "c", ex: "No sets", date: "2026-12-01", sets: [] },
      { ex: "No id", date: "2026-12-02", sets: [{ kg: 20, r: 5, warmup: 1, rir: "2", partials: "3", sec: "30" }] },
      { ex: "", date: "2026-12-02", sets: [{ kg: 1, r: 1 }] }
    ],
    body: [{ date: "2026-12-01", kg: "80.5", waist: "" }, { date: "nope", kg: 80 }, { date: "2026-12-02" }, { date: "2026-12-01", kg: 81 }],
    notes: { "2026-11-30": "good week", "2026-12-07": "  ", "junk": "x" },
    settings: { cycle: { length: 99, starts: ["2026-12-09", "bad"], overrides: { "2026-12-14": "deload", "2026-12-21": "maybe" }, rir: [3, "x"], style: "weird" }, goalKg: "75", plates: [5, "10"] },
    custom: [{ name: "Mine" }, null, { nope: 1 }]
  };
  const s = migrate(raw, TODAY);
  assert.equal(s.version, 2);
  assert.deepEqual(Object.keys(s.days), ["2026-12-01"]);
  assert.equal(s.lifts.length, 2);
  assert.deepEqual(s.lifts[0].sets, [{ kg: 60, r: 8 }, { kg: 0, r: 5 }, { kg: 0, r: 3 }]);
  assert.equal(s.lifts[0].id, "a");
  assert.ok(s.lifts[1].id && s.lifts[1].id !== "a");
  assert.deepEqual(s.lifts[1].sets[0], { kg: 20, r: 5, rir: 2, partials: 3, warmup: true, sec: 30 });
  assert.deepEqual(s.body, [{ date: "2026-12-01", kg: 81, waist: null, fat: null, muscle: null, visceral: null }]);
  assert.deepEqual(s.notes, { "2026-11-30": "good week" });
  assert.equal(s.settings.cycle.length, 12);
  assert.deepEqual(s.settings.cycle.starts, ["2026-12-07"]);
  assert.deepEqual(s.settings.cycle.overrides, { "2026-12-14": "deload" });
  assert.equal(s.settings.cycle.rir, null);
  assert.equal(s.settings.cycle.style, "both");
  assert.equal(s.settings.goalKg, 75);
  assert.deepEqual(s.settings.plates, [10, 5]);
  assert.deepEqual(s.custom, [{ name: "Mine" }]);
  assert.deepEqual(migrate(null, TODAY), emptyState(TODAY));
  assert.deepEqual(migrate(s, TODAY), s); // idempotent
});

test("cleanSet clamps", () => {
  assert.deepEqual(cleanSet({ kg: 5, r: 3.6, rir: 99 }), { kg: 5, r: 4, rir: 10 });
  assert.equal(cleanSet("x"), null);
});

test("migrate: program validation", () => {
  assert.equal(migrate({ program: { days: [] } }, TODAY).program, null);
  const p = { name: "x", days: Array.from({ length: 7 }, () => ({ name: "d", exercises: [] })) };
  const s = migrate({ program: p }, TODAY);
  assert.deepEqual(s.program, p); assert.notEqual(s.program, p);
});

test("mergeBackup", () => {
  const cur = migrate({
    days: { "2026-12-01": { rope: true, walk: true } },
    lifts: [{ id: "a", ex: "X", date: "2026-12-01", sets: [{ kg: 1, r: 1 }] }],
    body: [{ date: "2026-12-01", kg: 80 }], custom: [{ name: "Mine" }]
  }, TODAY);
  const incoming = {
    days: { "2026-12-01": { rope: false, note: "hi" }, "2026-12-02": { rope: true } },
    lifts: [{ id: "a", ex: "X", date: "2026-12-01", sets: [{ kg: 9, r: 9 }] }, { id: "b", ex: "Y", date: "2026-12-02", sets: [{ kg: 2, r: 2 }] }],
    body: [{ date: "2026-12-01", kg: 79 }, { date: "2026-12-03", kg: 78 }], custom: [{ name: "mine" }, { name: "Other" }], notes: { "2026-11-30": "n" }
  };
  const before = JSON.stringify(cur);
  const { state, summary } = mergeBackup(cur, incoming, TODAY);
  assert.equal(JSON.stringify(cur), before); // input untouched
  // Adds what's missing; what's already on the phone wins.
  assert.deepEqual(summary, { days: 2, lifts: 1, body: 1, notes: 1, restored: false });
  assert.deepEqual(state.days["2026-12-01"], { date: "2026-12-01", rope: true, walk: true, note: "hi" });
  assert.equal(state.lifts.length, 2); assert.equal(state.lifts[0].sets[0].kg, 1); // existing id kept
  assert.deepEqual(state.body.map((b) => [b.date, b.kg]).sort(), [["2026-12-01", 80], ["2026-12-03", 78]]);
  assert.deepEqual(state.custom.map((c) => c.name), ["Mine", "Other"]);
  // Settings and an edited plan on the phone are kept.
  const edited = { ...cur, program: { name: "Mine", days: Array.from({ length: 7 }, () => ({ name: "x", exercises: [] })) }, settings: { ...cur.settings, goalKg: 95 } };
  const kept = mergeBackup(edited, { ...incoming, settings: { cycle: { length: 6 } }, program: { name: "Theirs", days: Array.from({ length: 7 }, () => ({ name: "y", exercises: [] })) } }, TODAY).state;
  assert.equal(kept.settings.cycle.length, cur.settings.cycle.length);
  assert.equal(kept.settings.goalKg, 95);
  assert.equal(kept.program.name, "Mine");
  // An invalid plan in a backup never wipes yours.
  assert.equal(mergeBackup(edited, { days: {}, program: { days: [1, 2] } }, TODAY).state.program.name, "Mine");
  // A backup's plan is used when you never edited yours.
  assert.equal(mergeBackup(cur, { days: {}, program: { name: "Theirs", days: Array.from({ length: 7 }, () => ({ name: "y", exercises: [] })) } }, TODAY).state.program.name, "Theirs");
});

test("mergeBackup into an empty phone restores everything", () => {
  const { state, summary } = mergeBackup(migrate({}, TODAY), { days: { "2026-12-01": { rope: true } }, settings: { goalKg: 90, cycle: { length: 6 } } }, TODAY);
  assert.equal(summary.restored, true);
  assert.equal(state.settings.goalKg, 90);
  assert.equal(state.settings.cycle.length, 6);
});

test("createStore: load, pre-v2 backup, update, subscribe", () => {
  const old = { days: { "2026-12-01": { rope: true } }, lifts: [{ id: "a", ex: "X", date: "2026-12-01", sets: [{ kg: "5", r: "5" }] }] };
  const { storage, store } = mkStore({ [KEY]: JSON.stringify(old) });
  const s = store.load();
  assert.equal(s.version, 2);
  assert.deepEqual(JSON.parse(storage.getItem(PRE_V2_BACKUP_KEY)), old); // untouched copy of the old data
  assert.equal(JSON.parse(storage.getItem(KEY)).version, 2); // saved as v2
  assert.equal(s.lifts[0].sets[0].kg, 5);
  // a second load must not overwrite the backup
  storage.setItem(KEY, JSON.stringify({ days: {}, lifts: [] }));
  store.load();
  assert.deepEqual(JSON.parse(storage.getItem(PRE_V2_BACKUP_KEY)), old);

  const seen = [];
  const off = store.subscribe((i) => seen.push(i));
  store.update((st) => { st.days["2026-12-05"] = { date: "2026-12-05", rope: true }; }, { why: "t" });
  assert.deepEqual(seen, [{ why: "t" }]);
  assert.equal(JSON.parse(storage.getItem(KEY)).days["2026-12-05"].rope, true);
  off();
  store.update(() => {});
  assert.equal(seen.length, 1);
});

test("createStore: fresh and corrupt storage", () => {
  assert.equal(mkStore().store.load().lifts.length, 0);
  const { storage, store } = mkStore({ [KEY]: "{not json" });
  assert.equal(store.load().version, 2);
  assert.equal(storage.getItem(PRE_V2_BACKUP_KEY), null);
  const failing = createStore({ storage: { getItem: () => null, setItem() { throw new Error("full"); }, removeItem() {} }, today: () => TODAY });
  let err = null; failing.onError = (e) => { err = e; };
  assert.equal(failing.save(), false); assert.equal(err.message, "full"); assert.ok(failing.lastError);
});

test("createStore: import, export, wipe, draft", () => {
  const { storage, store } = mkStore();
  store.load();
  const events = [];
  store.subscribe((i) => events.push(i));
  const summary = store.importData({ days: { "2026-12-02": { rope: true } }, lifts: [{ id: "z", ex: "X", date: "2026-12-02", sets: [{ kg: 1, r: 1 }] }] });
  assert.deepEqual(summary, { days: 1, lifts: 1, body: 0, notes: 0, restored: true });
  assert.deepEqual(events.at(-1), { import: true });
  assert.equal(store.state.lifts.length, 1);
  assert.equal(JSON.parse(storage.getItem(KEY)).lifts.length, 1);
  assert.throws(() => store.importData({ hello: 1 }), /Not a Training Log backup/);
  assert.throws(() => store.importData([]), /Not a Training Log backup/);
  assert.throws(() => store.importData(null));
  const ex = store.exportData();
  assert.equal(ex.app, "traininglog"); assert.equal(ex.lifts.length, 1); assert.ok(ex.exportedAt);
  assert.notEqual(ex.lifts, store.state.lifts);

  assert.equal(store.draft.get(), null);
  store.draft.set({ ex: "X", sets: [1] });
  assert.deepEqual(store.draft.get(), { ex: "X", sets: [1] });
  assert.ok(storage.getItem(DRAFT_KEY));
  store.draft.clear();
  assert.equal(store.draft.get(), null);
  store.draft.set({ a: 1 });
  store.wipe();
  assert.equal(store.state.lifts.length, 0); assert.equal(store.draft.get(), null);
  assert.deepEqual(events.at(-1), { wipe: true });
});

test("unreadable stored data is kept aside before anything overwrites it", () => {
  const storage = memoryStorage({ [KEY]: "{not json" });
  const store = createStore({ storage, today: () => "2026-12-07" });
  store.load();
  store.update((s) => { s.notes["2026-12-07"] = "x"; });
  assert.equal(storage.getItem(CORRUPT_KEY), "{not json");
});

test("reload picks up data saved by another tab and notifies", () => {
  const storage = memoryStorage();
  const a = createStore({ storage, today: () => "2026-12-07" }), b = createStore({ storage, today: () => "2026-12-07" });
  a.load(); b.load();
  let seen = null;
  b.subscribe((info) => { seen = info; });
  a.update((s) => { s.notes["2026-12-07"] = "from a"; });
  b.reload();
  assert.equal(b.state.notes["2026-12-07"], "from a");
  assert.deepEqual(seen, { external: true });
});
