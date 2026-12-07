// Exercise library: every exercise the app knows, with metadata, form guide and
// variations. Built-in entries live in data/exercises/*.js; exercises you create
// in the app are stored with your data and merged in with setCustomExercises().

import LOWER from "../../data/exercises/lower.js";
import PUSH from "../../data/exercises/push.js";
import PULL from "../../data/exercises/pull.js";
import OTHER from "../../data/exercises/other.js";

export const MUSCLES = {
  chest: "Chest", back: "Back", shoulders: "Shoulders", biceps: "Biceps", triceps: "Triceps",
  quads: "Quads", hamstrings: "Hamstrings", glutes: "Glutes", calves: "Calves", core: "Core", lowerback: "Lower back"
};

export const PATTERNS = [
  "Squat", "Hinge", "Lunge", "Quads", "Hamstrings", "Glutes", "Calves",
  "Horizontal push", "Vertical push", "Horizontal pull", "Vertical pull", "Shoulders", "Arms",
  "Core", "Carry", "Mobility", "Conditioning", "Other"
];

export const EQUIPMENT = {
  barbell: "Barbell", dumbbell: "Dumbbell", kettlebell: "Kettlebell", machine: "Machine", cable: "Cable",
  band: "Band", bodyweight: "Bodyweight", "trap-bar": "Trap bar", smith: "Smith machine", other: "Other"
};

// How sets are logged:
//   weight     kg × reps (dumbbells are logged per dumbbell)
//   bodyweight reps, with optional added kg
//   band       reps (kg field unused)
//   time       seconds per set, with optional kg (planks, carries, stretches)
//   cardio     minutes (stored as seconds), optional distance
export const KINDS = ["weight", "bodyweight", "band", "time", "cardio"];

const LOWER_PATTERNS = new Set(["Squat", "Hinge", "Lunge", "Quads", "Hamstrings", "Glutes", "Calves"]);

export const FALLBACK_GUIDE = {
  setup: "Start with a weight you can control through the full range of motion.",
  cues: ["Move at a steady tempo and keep the effort in the target muscle.", "Brace your trunk before each rep.", "Stop the set when form starts to change."],
  mistakes: ["Rushing the reps", "Using momentum", "Training through sharp pain"]
};

export const slugify = (name) => String(name).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "exercise";
const key = (s) => String(s ?? "").trim().toLowerCase();

/** Default progression step in kg for an exercise. */
export function defaultIncrement(ex) {
  const lower = LOWER_PATTERNS.has(ex.pattern);
  switch (ex.equipment) {
    case "barbell": return lower ? 5 : 2.5;
    case "trap-bar": return 5;
    case "smith": return lower ? 5 : 2.5;
    case "dumbbell": return 2;
    case "kettlebell": return 4;
    case "machine": return 5;
    case "cable": return 2.5;
    case "band": case "bodyweight": return 0;
    default: return 2.5;
  }
}

function normalize(e, extra = {}) {
  const ex = { ...e, ...extra };
  ex.name = String(ex.name || "").trim();
  ex.id = ex.id || slugify(ex.name);
  ex.aliases = Array.isArray(ex.aliases) ? ex.aliases : [];
  ex.pattern = PATTERNS.includes(ex.pattern) ? ex.pattern : "Other";
  ex.equipment = EQUIPMENT[ex.equipment] ? ex.equipment : "other";
  ex.kind = KINDS.includes(ex.kind) ? ex.kind : "weight";
  const m = ex.muscles || {};
  ex.muscles = {
    primary: (m.primary || []).filter((x) => MUSCLES[x]),
    secondary: (m.secondary || []).filter((x) => MUSCLES[x])
  };
  ex.increment = Number.isFinite(Number(ex.increment)) && ex.increment !== null && ex.increment !== "" ? Number(ex.increment) : defaultIncrement(ex);
  ex.plates = ex.plates ?? (ex.equipment === "barbell" || ex.equipment === "trap-bar");
  ex.unilateral = !!ex.unilateral;
  ex.variations = Array.isArray(ex.variations) ? ex.variations : [];
  ex.easier = ex.easier || null;
  ex.harder = ex.harder || null;
  ex.setup = ex.setup || FALLBACK_GUIDE.setup;
  ex.cues = Array.isArray(ex.cues) && ex.cues.length ? ex.cues : FALLBACK_GUIDE.cues;
  ex.mistakes = Array.isArray(ex.mistakes) && ex.mistakes.length ? ex.mistakes : FALLBACK_GUIDE.mistakes;
  ex.video = ex.video || `${ex.name} exercise form`;
  return ex;
}

export const BUILTIN = [...LOWER, ...PUSH, ...PULL, ...OTHER].map((e) => normalize(e));

let custom = [];
let list = [];
const index = new Map();

function rebuild() {
  index.clear();
  const customNames = new Set(custom.map((c) => key(c.name)));
  list = [...BUILTIN.filter((b) => !customNames.has(key(b.name))), ...custom];
  // Ids and names first, aliases last so an alias never shadows a real name.
  for (const e of list) { index.set(key(e.id), e); index.set(key(e.name), e); }
  for (const e of list) for (const a of e.aliases) if (!index.has(key(a))) index.set(key(a), e);
}
rebuild();

/** Replace the user's custom exercises (from state.custom). */
export function setCustomExercises(items) {
  custom = (Array.isArray(items) ? items : []).filter((e) => e && e.name).map((e) => normalize(e, { custom: true }));
  rebuild();
}

export const allExercises = () => list;

/** Look up by id, name or alias (case-insensitive). Returns null if unknown. */
export const getExercise = (nameOrId) => index.get(key(nameOrId)) || null;

/** Always returns an exercise object; unknown names get a generic stub so old logs still work. */
export function exerciseOrStub(name) {
  return getExercise(name) || normalize({ name: String(name || "Exercise"), pattern: "Other", equipment: "other", kind: "weight", stub: true });
}

/** The display name for any name, id or alias. */
export const canonicalName = (nameOrId) => getExercise(nameOrId)?.name || String(nameOrId);

/**
 * Swaps for an exercise, best first: its own variations, then easier/harder,
 * then exercises that list it as a variation, then the same pattern.
 */
export function variationsOf(nameOrId, { samePattern = true, limit = 30 } = {}) {
  const ex = getExercise(nameOrId);
  if (!ex) return [];
  const out = [], seen = new Set([ex.id]);
  const push = (e) => { if (e && !seen.has(e.id)) { seen.add(e.id); out.push(e); } };
  ex.variations.forEach((v) => push(getExercise(v)));
  push(getExercise(ex.easier));
  push(getExercise(ex.harder));
  list.forEach((e) => { if (e.variations.some((v) => getExercise(v) === ex)) push(e); });
  if (samePattern) list.filter((e) => e.pattern === ex.pattern).forEach(push);
  return out.slice(0, limit);
}

/** Search by text and optional filters. Name prefix matches rank first. */
export function searchExercises(query = "", { pattern, equipment, muscle, kind } = {}) {
  const q = key(query);
  return list
    .filter((e) => (!pattern || e.pattern === pattern) && (!equipment || e.equipment === equipment) && (!kind || e.kind === kind) &&
      (!muscle || e.muscles.primary.includes(muscle) || e.muscles.secondary.includes(muscle)))
    .map((e) => {
      if (!q) return { e, s: 3 };
      const n = key(e.name);
      if (n.startsWith(q)) return { e, s: 0 };
      if (n.split(/[\s/-]+/).some((w) => w.startsWith(q))) return { e, s: 1 };
      if (n.includes(q) || e.aliases.some((a) => key(a).includes(q)) || key(e.pattern).includes(q) || key(e.equipment).includes(q)) return { e, s: 2 };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => a.s - b.s || a.e.name.localeCompare(b.e.name))
    .map((x) => x.e);
}

/** Problems in the built-in library, used by the tests. */
export function validateLibrary(items = BUILTIN) {
  const problems = [], ids = new Set(), names = new Set();
  const raw = [...LOWER, ...PUSH, ...PULL, ...OTHER];
  raw.forEach((r) => {
    if (!PATTERNS.includes(r.pattern)) problems.push(`${r.name}: unknown pattern "${r.pattern}"`);
    if (!EQUIPMENT[r.equipment]) problems.push(`${r.name}: unknown equipment "${r.equipment}"`);
    if (!KINDS.includes(r.kind)) problems.push(`${r.name}: unknown kind "${r.kind}"`);
    [...(r.muscles?.primary || []), ...(r.muscles?.secondary || [])].forEach((m) => { if (!MUSCLES[m]) problems.push(`${r.name}: unknown muscle "${m}"`); });
    if (!(r.muscles?.primary || []).length && !["Mobility", "Conditioning"].includes(r.pattern)) problems.push(`${r.name}: no primary muscles`);
    if (!r.setup || !Array.isArray(r.cues) || r.cues.length < 2 || !Array.isArray(r.mistakes) || r.mistakes.length < 2) problems.push(`${r.name}: guide incomplete`);
  });
  items.forEach((e) => {
    if (ids.has(e.id)) problems.push(`duplicate id ${e.id}`);
    if (names.has(key(e.name))) problems.push(`duplicate name ${e.name}`);
    ids.add(e.id); names.add(key(e.name));
  });
  items.forEach((e) => {
    [...e.variations, e.easier, e.harder].filter(Boolean).forEach((v) => {
      if (!items.some((x) => x.id === v)) problems.push(`${e.name}: variation "${v}" not found`);
    });
  });
  return problems;
}
