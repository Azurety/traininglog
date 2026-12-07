// Small pure helpers shared by every module. No DOM access here, so these run
// in Node tests too.

export const pad = (n) => String(n).padStart(2, "0");

/** Local date → "YYYY-MM-DD". */
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "YYYY-MM-DD" → local Date at midnight. */
export const parse = (s) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };

export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** "YYYY-MM-DD" shifted by n days. */
export const shift = (s, n) => ymd(addDays(parse(s), n));

export const todayStr = () => ymd(new Date());

/** Day of week for a date string: 0 = Sunday … 6 = Saturday. */
export const dow = (s) => parse(s).getDay();

/** Monday of the week containing the date string (weeks run Monday–Sunday). */
export const mondayOf = (s) => { const d = parse(s); return ymd(addDays(d, -((d.getDay() + 6) % 7))); };

/** Whole days from a to b (b − a), DST-safe. */
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

export const fmt = (s) => parse(s).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
export const fmtShort = (s) => parse(s).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const isNum = (v) => v != null && v !== "" && Number.isFinite(Number(v));
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Round to the nearest step (e.g. 2.5 kg). step <= 0 returns v unchanged. */
export const roundTo = (v, step) => (step > 0 ? Math.round(v / step) * step : v);
/** Round down to a step, used for deload loads so they never round up. */
export const floorTo = (v, step) => (step > 0 ? Math.floor(v / step + 1e-9) * step : v);

export const one = (v) => Number(v).toFixed(1);
export const int = (v) => Math.round(v).toLocaleString();
/** 80 → "80", 82.5 → "82.5", 82.25 → "82.25". */
export const kgStr = (v) => (isNum(v) ? String(Math.round(Number(v) * 100) / 100) : "");
export const signed = (v, digits = 1) => (v > 0 ? "+" : "") + Number(v).toFixed(digits);
export const plural = (n, word, many = word + "s") => `${n} ${n === 1 ? word : many}`;

/** [6, 8] → "6–8", [8, 8] or 8 → "8". */
export const rangeStr = (r) => {
  if (r == null) return "";
  if (!Array.isArray(r)) return String(r);
  return r[0] === r[1] || r[1] == null ? String(r[0]) : `${r[0]}–${r[1]}`;
};

/** Seconds → "45 s", "1:30", "2 min". */
export const secStr = (s) => {
  s = Math.round(Number(s) || 0);
  if (s < 60) return `${s} s`;
  if (s % 60 === 0) return `${s / 60} min`;
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

export const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
export const sum = (arr, f = (x) => x) => arr.reduce((n, x) => n + (Number(f(x)) || 0), 0);
export const byDate = (a, b) => a.date.localeCompare(b.date) || (a.ts || 0) - (b.ts || 0);
