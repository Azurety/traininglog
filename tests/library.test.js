import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  validateLibrary, getExercise, searchExercises, setCustomExercises, exerciseOrStub, allExercises, canonicalName, variationsOf,
  defaultIncrement, slugify, MUSCLES, PATTERNS, BUILTIN
} from "../js/core/library.js";

const files = await Promise.all(["lower", "push", "pull", "other"].map((f) => import(`../data/exercises/${f}.js`)));
const empty = files.some((m) => !m.default.length);

beforeEach(() => setCustomExercises([]));
after(() => setCustomExercises([]));

test("validateLibrary has no problems", { skip: empty && "exercise data not written yet" }, () => {
  assert.deepEqual(validateLibrary(), []);
});

test("validateLibrary detects problems", () => {
  const good = { id: "a", name: "A", variations: [] };
  const problems = validateLibrary([good, { id: "a", name: "a", variations: ["ghost"], easier: null }]);
  assert.ok(problems.some((p) => p.includes("duplicate id a")));
  assert.ok(problems.some((p) => p.includes("duplicate name")));
  assert.ok(problems.some((p) => p.includes("ghost")));
});

test("getExercise: case-insensitive, ids and aliases", () => {
  setCustomExercises([{ name: "Lib Test Press", aliases: ["LTP", "Lib press"], pattern: "Horizontal push", equipment: "barbell", kind: "weight", muscles: { primary: ["chest"] } }]);
  const e = getExercise("lib test press");
  assert.equal(e.name, "Lib Test Press"); assert.equal(e.id, "lib-test-press");
  assert.equal(getExercise("LTP"), e); assert.equal(getExercise(" Lib Press "), e); assert.equal(getExercise("LIB-TEST-PRESS"), e);
  assert.equal(getExercise("nothing like this"), null);
  assert.equal(canonicalName("ltp"), "Lib Test Press"); assert.equal(canonicalName("Unknown x"), "Unknown x");
  if (!empty) assert.equal(getExercise("back squat").name, "Back squat");
});

test("an alias never shadows a real name", () => {
  setCustomExercises([
    { name: "Alias Owner", aliases: ["Alias Target"], muscles: { primary: ["chest"] } },
    { name: "Alias Target", muscles: { primary: ["back"] } }
  ]);
  assert.equal(getExercise("alias target").name, "Alias Target");
});

test("searchExercises ranking and filters", () => {
  setCustomExercises([
    { name: "Zqx press", pattern: "Horizontal push", equipment: "barbell", kind: "weight", muscles: { primary: ["chest"], secondary: ["triceps"] } },
    { name: "Wide zqx", pattern: "Horizontal pull", equipment: "cable", kind: "weight", muscles: { primary: ["back"] } },
    { name: "Inzqxside", aliases: [], pattern: "Core", equipment: "bodyweight", kind: "time", muscles: { primary: ["core"] } }
  ]);
  assert.deepEqual(searchExercises("zqx").map((e) => e.name), ["Zqx press", "Wide zqx", "Inzqxside"]); // prefix, word prefix, substring
  assert.deepEqual(searchExercises("ZQX", { equipment: "cable" }).map((e) => e.name), ["Wide zqx"]);
  assert.deepEqual(searchExercises("zqx", { muscle: "triceps" }).map((e) => e.name), ["Zqx press"]);
  assert.deepEqual(searchExercises("zqx", { pattern: "Core", kind: "time" }).map((e) => e.name), ["Inzqxside"]);
  assert.deepEqual(searchExercises("qqqqzzzz"), []);
  assert.equal(searchExercises("").length, allExercises().length);
});

test("setCustomExercises overrides built-ins and normalizes", () => {
  const before = allExercises().length;
  setCustomExercises([{ name: "Custom one", muscles: { primary: ["chest", "bogus"] } }]);
  const c = getExercise("Custom one");
  assert.equal(c.custom, true); assert.equal(c.kind, "weight"); assert.equal(c.pattern, "Other"); assert.equal(c.equipment, "other");
  assert.deepEqual(c.muscles, { primary: ["chest"], secondary: [] });
  assert.equal(c.increment, 2.5); assert.ok(c.cues.length >= 2);
  assert.equal(allExercises().length, before + 1);
  if (BUILTIN.length) {
    const b = BUILTIN[0];
    setCustomExercises([{ name: b.name.toUpperCase(), pattern: "Core", equipment: "bodyweight", kind: "time" }]);
    assert.equal(getExercise(b.name).custom, true);
    assert.equal(allExercises().length, before);
  }
  setCustomExercises(null);
  assert.equal(getExercise("Custom one"), null);
  assert.equal(allExercises().length, before);
});

test("exerciseOrStub", () => {
  const s = exerciseOrStub("Totally unknown lift");
  assert.equal(s.name, "Totally unknown lift"); assert.equal(s.stub, true); assert.equal(s.kind, "weight"); assert.equal(s.increment, 2.5);
  assert.ok(s.cues.length);
  assert.equal(exerciseOrStub(undefined).name, "Exercise");
  setCustomExercises([{ name: "Real thing", pattern: "Core", equipment: "bodyweight", kind: "time" }]);
  assert.equal(exerciseOrStub("real thing").kind, "time");
});

test("variationsOf, defaultIncrement, slugify, constants", () => {
  setCustomExercises([
    { name: "Var a", pattern: "Squat", equipment: "barbell", kind: "weight", variations: ["var-b"], harder: "var-c", muscles: { primary: ["quads"] } },
    { name: "Var b", pattern: "Squat", equipment: "machine", kind: "weight", muscles: { primary: ["quads"] } },
    { name: "Var c", pattern: "Squat", equipment: "barbell", kind: "weight", muscles: { primary: ["quads"] } }
  ]);
  const v = variationsOf("Var a", { samePattern: false }).map((e) => e.name);
  assert.deepEqual(v, ["Var b", "Var c"]);
  assert.ok(variationsOf("var b", { samePattern: false }).map((e) => e.name).includes("Var a")); // reverse link
  assert.deepEqual(variationsOf("nope"), []);
  assert.equal(defaultIncrement({ equipment: "barbell", pattern: "Squat" }), 5);
  assert.equal(defaultIncrement({ equipment: "barbell", pattern: "Horizontal push" }), 2.5);
  assert.equal(defaultIncrement({ equipment: "band", pattern: "Core" }), 0);
  assert.equal(slugify("Trap-bar deadlift!"), "trap-bar-deadlift");
  assert.ok(Object.keys(MUSCLES).length === 11 && PATTERNS.includes("Squat"));
});
