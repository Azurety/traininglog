// State, persistence, schema migration, backup import/export and change events.
// Pure apart from the storage object passed in, so it can be tested in Node.

import { clone, isNum, uid, parse, ymd, mondayOf, todayStr } from "./util.js";

export const KEY = "trainingLog.v1";          // historical name: never change it, or data is lost
export const DRAFT_KEY = "trainingLog.draft"; // the in-progress workout
export const PRE_V2_BACKUP_KEY = "trainingLog.v1.pre-v2";
export const CORRUPT_KEY = "trainingLog.v1.unreadable"; // a copy of stored data that could not be parsed
export const VERSION = 2;

export function defaultSettings(today = todayStr()) {
  return {
    cycle: {
      enabled: true,
      starts: [mondayOf(today)],
      length: 5,
      style: "both",
      setsPct: 50,
      loadPct: 90,
      deloadRir: 4,
      rir: null,
      overrides: {}
    },
    barKg: 20,
    plates: [25, 20, 15, 10, 5, 2.5, 1.25],
    rest: { default: 90, auto: true, sound: true, vibrate: true },
    goalKg: null,
    showRir: true,
    showPartials: false,
    warmups: true
  };
}

export function emptyState(today = todayStr()) {
  return { version: VERSION, days: {}, lifts: [], body: [], notes: {}, program: null, custom: [], settings: defaultSettings(today) };
}

// ---------- sanitizers ----------
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const num = (v, fallback = null) => (isNum(v) ? Number(v) : fallback);
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parse(s)) && ymd(parse(s)) === s;

export function cleanSet(s) {
  if (!obj(s)) return null;
  const out = { kg: num(s.kg, 0), r: Math.max(0, Math.round(num(s.r, 0))) };
  if (isNum(s.rir)) out.rir = Math.max(0, Math.min(10, Number(s.rir)));
  if (isNum(s.partials) && Number(s.partials) > 0) out.partials = Math.round(Number(s.partials));
  if (s.warmup) out.warmup = true;
  if (isNum(s.sec) && Number(s.sec) > 0) out.sec = Math.round(Number(s.sec));
  if (isNum(s.km) && Number(s.km) > 0) out.km = Number(s.km);
  if (out.kg < 0) out.kg = 0;
  return out;
}

export function cleanLift(l) {
  if (!obj(l) || !l.ex || !isDate(String(l.date))) return null;
  const sets = (Array.isArray(l.sets) ? l.sets : []).map(cleanSet).filter(Boolean);
  if (!sets.length) return null;
  const out = { id: String(l.id || uid()), ex: String(l.ex), date: String(l.date), ts: num(l.ts, parse(String(l.date)).getTime()), sets };
  if (l.note) out.note = String(l.note);
  if (l.swappedFrom) out.swappedFrom = String(l.swappedFrom);
  if (l.deload) out.deload = true;
  return out;
}

const BODY_KEYS = ["kg", "waist", "fat", "muscle", "visceral"];
export function cleanBody(b) {
  if (!obj(b) || !isDate(String(b.date))) return null;
  const out = { date: String(b.date) };
  BODY_KEYS.forEach((k) => { out[k] = num(b[k]); });
  return BODY_KEYS.some((k) => out[k] != null) ? out : null;
}

export function cleanDay(date, d) {
  if (!obj(d) || !isDate(date)) return null;
  const out = { ...d, date };
  if (out.swaps && !obj(out.swaps)) delete out.swaps;
  if (out.added && !Array.isArray(out.added)) delete out.added;
  if (out.readiness && !obj(out.readiness)) delete out.readiness;
  return out;
}

function cleanSettings(raw, today) {
  const def = defaultSettings(today), s = obj(raw) || {};
  const c = obj(s.cycle) || {};
  const starts = (Array.isArray(c.starts) ? c.starts : []).filter(isDate).map(mondayOf);
  const out = {
    cycle: {
      enabled: c.enabled ?? def.cycle.enabled,
      starts: starts.length ? [...new Set(starts)].sort() : def.cycle.starts,
      length: Math.max(2, Math.min(12, Math.round(num(c.length, def.cycle.length)))),
      style: ["volume", "intensity", "both"].includes(c.style) ? c.style : def.cycle.style,
      setsPct: Math.max(10, Math.min(100, num(c.setsPct, def.cycle.setsPct))),
      loadPct: Math.max(50, Math.min(100, num(c.loadPct, def.cycle.loadPct))),
      deloadRir: Math.max(0, Math.min(6, num(c.deloadRir, def.cycle.deloadRir))),
      rir: Array.isArray(c.rir) && c.rir.length && c.rir.every(isNum) ? c.rir.map(Number) : null,
      overrides: Object.fromEntries(Object.entries(obj(c.overrides) || {}).filter(([k, v]) => isDate(k) && (v === "deload" || v === "train")))
    },
    barKg: num(s.barKg, def.barKg),
    plates: Array.isArray(s.plates) && s.plates.every(isNum) ? s.plates.map(Number).filter((p) => p > 0).sort((a, b) => b - a) : def.plates,
    rest: { ...def.rest, ...(obj(s.rest) || {}) },
    goalKg: num(s.goalKg),
    showRir: s.showRir ?? def.showRir,
    showPartials: s.showPartials ?? def.showPartials,
    warmups: s.warmups ?? def.warmups
  };
  out.rest.default = Math.max(10, Math.min(600, num(out.rest.default, def.rest.default)));
  return out;
}

function cleanProgram(p) {
  if (!obj(p) || !Array.isArray(p.days) || p.days.length !== 7) return null;
  return clone(p);
}

/** Bring any stored or imported object up to the current schema. Pure. */
export function migrate(raw, today = todayStr()) {
  const j = obj(raw) || {};
  const days = {};
  Object.entries(obj(j.days) || {}).forEach(([k, v]) => { const d = cleanDay(k, v); if (d) days[k] = d; });
  const notes = {};
  Object.entries(obj(j.notes) || {}).forEach(([k, v]) => { if (isDate(k) && typeof v === "string" && v.trim()) notes[k] = v; });
  const body = [];
  (Array.isArray(j.body) ? j.body : []).forEach((b) => { const c = cleanBody(b); if (c) { const i = body.findIndex((x) => x.date === c.date); if (i >= 0) body[i] = c; else body.push(c); } });
  const ids = new Set();
  const lifts = (Array.isArray(j.lifts) ? j.lifts : []).map(cleanLift).filter((l) => l && !ids.has(l.id) && ids.add(l.id));
  return {
    version: VERSION,
    days, lifts, body, notes,
    program: cleanProgram(j.program),
    custom: (Array.isArray(j.custom) ? j.custom : []).filter((e) => obj(e) && e.name).map(clone),
    settings: cleanSettings(j.settings, today)
  };
}

/** True when a state holds no training data yet (a new phone or a wiped one). */
export const isEmptyState = (st) => !Object.keys(st.days).length && !st.lifts.length && !st.body.length && !Object.keys(st.notes).length;

/**
 * Merge a backup into the current state. Returns { state, summary }.
 * - Into an empty phone it restores everything, including the edited plan and settings.
 * - Otherwise it only ADDS what's missing and keeps what you already have: same-day
 *   fields, notes and body entries already on the phone win, and your plan and
 *   settings stay (a backup's plan is used only if you never edited yours).
 */
export function mergeBackup(current, incoming, today = todayStr()) {
  const inc = migrate(incoming, today), cur = clone(current);
  const restore = isEmptyState(cur);
  const summary = { days: 0, lifts: 0, body: 0, notes: 0, restored: restore };
  Object.entries(inc.days).forEach(([k, v]) => {
    const had = cur.days[k];
    const merged = { ...v, ...(had || {}) };
    if (!had || JSON.stringify(merged) !== JSON.stringify(had)) summary.days++;
    cur.days[k] = merged;
  });
  Object.entries(inc.notes).forEach(([k, v]) => { if (!cur.notes[k]) { cur.notes[k] = v; summary.notes++; } });
  const ids = new Set(cur.lifts.map((l) => l.id));
  inc.lifts.forEach((l) => { if (!ids.has(l.id)) { cur.lifts.push(l); ids.add(l.id); summary.lifts++; } });
  const bodyDates = new Set(cur.body.map((b) => b.date));
  inc.body.forEach((b) => { if (!bodyDates.has(b.date)) { cur.body.push(b); bodyDates.add(b.date); summary.body++; } });
  const names = new Set(cur.custom.map((c) => c.name.toLowerCase()));
  inc.custom.forEach((c) => { if (!names.has(c.name.toLowerCase())) cur.custom.push(c); });
  if (inc.program && (restore || !cur.program)) cur.program = inc.program;
  if (restore && incoming && obj(incoming.settings)) cur.settings = inc.settings;
  return { state: cur, summary };
}

/**
 * The app's store. `storage` is localStorage in the browser or any object with
 * getItem/setItem/removeItem in tests.
 */
export function createStore({ storage = globalThis.localStorage, today = todayStr } = {}) {
  let state = emptyState(today());
  const subs = new Set();
  const store = {
    lastError: null,
    onError: null,
    get state() { return state; },

    load() {
      let raw = null, text = null;
      try { text = storage.getItem(KEY); raw = JSON.parse(text || "null"); }
      catch (e) {
        raw = null;
        // Never let the next save destroy data we couldn't read: keep the text aside.
        try { if (text && !storage.getItem(CORRUPT_KEY)) storage.setItem(CORRUPT_KEY, text); } catch (e2) { /* ignore */ }
      }
      if (raw && !raw.version) {
        // First run after the v2 update: keep an untouched copy of the old data.
        try { if (!storage.getItem(PRE_V2_BACKUP_KEY)) storage.setItem(PRE_V2_BACKUP_KEY, JSON.stringify(raw)); } catch (e) { /* ignore */ }
      }
      state = migrate(raw, today());
      if (raw && !raw.version) store.save();
      return state;
    },

    save() {
      try { storage.setItem(KEY, JSON.stringify(state)); store.lastError = null; return true; }
      catch (e) { store.lastError = e; if (store.onError) store.onError(e); return false; }
    },

    /** Change state: `fn(state)` mutates it in place. Saves and notifies subscribers. */
    update(fn, info = {}) {
      fn(state);
      store.save();
      subs.forEach((s) => s(info));
      return state;
    },

    /** Re-read storage (another tab saved) and notify subscribers. */
    reload() {
      store.load();
      subs.forEach((s) => s({ external: true }));
      return state;
    },

    /** Call fn(info) after every update. Returns an unsubscribe function. */
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },

    exportData() {
      return { app: "traininglog", exportedAt: new Date().toISOString(), ...clone(state) };
    },

    /** Merge a parsed backup. Throws if it isn't a backup. */
    importData(obj) {
      if (!obj || typeof obj !== "object" || Array.isArray(obj) || !("days" in obj || "lifts" in obj || "body" in obj)) throw new Error("Not a Training Log backup");
      const { state: next, summary } = mergeBackup(state, obj, today());
      state = next;
      store.save();
      subs.forEach((s) => s({ import: true }));
      return summary;
    },

    wipe() {
      state = emptyState(today());
      store.save();
      store.draft.clear();
      subs.forEach((s) => s({ wipe: true }));
    },

    // The in-progress workout, kept separately so a closed tab doesn't lose it.
    draft: {
      get() { try { return JSON.parse(storage.getItem(DRAFT_KEY) || "null"); } catch (e) { return null; } },
      set(d) { try { storage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } },
      clear() { try { storage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ } }
    }
  };
  return store;
}

/** In-memory storage for tests. */
export function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _map: m };
}
