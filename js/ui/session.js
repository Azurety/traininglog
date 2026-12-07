// Full-screen workout mode: one card per exercise, set rows with a big ✓, warm-ups,
// plate maths, the rest timer, a draft that survives closing, and a summary on finish.
import { esc, uid, fmt, kgStr, isNum, plural, sum } from "../core/util.js";
import { slotsFor, dayTemplate, cycleWeek, parseSlot, defaultSlot } from "../core/program.js";
import { suggest, warmupSets, platesFor, prMap, workingSets } from "../core/progression.js";
import { exerciseOrStub } from "../core/library.js";
import { on, openDialog, confirmAsk, toast } from "./dom.js";
import { openGuide } from "./guide.js";
import { pickExercise } from "./picker.js";
import { startRest, stopRest } from "./timer.js";

let active = null; // the open workout, so a second tap doesn't open two

const num = (v) => (isNum(v) ? Number(v) : 0);
const notify = () => document.dispatchEvent(new CustomEvent("session-change"));

// ---------- workout model ----------
const kindOf = (name) => exerciseOrStub(name).kind;
const timedKind = (kind) => kind === "time" || kind === "cardio";
const blankSet = (o = {}) => ({ kg: "", r: "", rir: "", pt: "", s: "", done: false, touched: false, ...o });

// Prefilled values for working set j from the suggestion and the last session.
function prefill(sug, j, kind) {
  const ws = sug.last ? workingSets(sug.last) : [];
  const last = ws[j] || ws[ws.length - 1] || null;
  if (timedKind(kind) || (sug.sec && !sug.reps)) {
    const sec = sug.targetSec ?? last?.sec ?? (sug.sec ? sug.sec[1] : 0);
    return blankSet({ s: sec ? String(kind === "cardio" ? Math.round((sec / 60) * 10) / 10 : sec) : "" });
  }
  const kg = sug.kg > 0 ? sug.kg : last && num(last.kg) > 0 ? num(last.kg) : "";
  const r = sug.targetReps ?? (sug.reps ? sug.reps[1] : last?.r ?? "");
  return blankSet({ kg: kg === "" ? "" : kgStr(kg), r: r === "" || r == null ? "" : String(r) });
}

// Build the exercise model (prescription, warm-ups, empty sets) for a slot.
function buildExercise(ctx, slot, date) {
  const s = ctx.store.state, week = cycleWeek(s.settings.cycle, date);
  const sug = suggest(s, slot, date, week), exercise = exerciseOrStub(slot.ex), kind = exercise.kind;
  const sets = Array.from({ length: sug.sets }, (_, j) => prefill(sug, j, kind));
  const target = sug.kg > 0 ? sug.kg : 0;
  const warm = s.settings.warmups && exercise.plates && target > 0
    ? warmupSets(target, { barKg: s.settings.barKg }).map((w) => ({ kg: kgStr(w.kg), r: String(w.r), done: false })) : [];
  return {
    id: uid(), slot, planned: slot.planned || slot.ex, orig: slot.base || slot.planned || slot.ex, ex: slot.ex, added: !!slot.added,
    display: sug.display, reason: sug.reason, kind, rest: sug.rest, rirTarget: sug.rir, deload: sug.deload,
    plates: !!exercise.plates && kind === "weight", hasRirCol: kind === "weight" || kind === "bodyweight" || kind === "band",
    warm, warmOpen: false, sets, note: "", open: false, storeEx: slot.ex
  };
}

const complete = (x) => x.sets.length > 0 && x.sets.every((t) => t.done);

/** Has the user done anything on this card (ticked or typed a set, or written a note)? */
const worked = (x) => x.sets.some((t) => t.done || t.touched) || (x.warm || []).some((t) => t.done) || !!(x.note || "").trim();

/**
 * Bring a resumed draft in line with the day's plan as it is now (swaps, added
 * exercises or plan edits made on Today since the workout started). Cards with
 * work on them are kept exactly as they are.
 */
function reconcile(ctx, W, date) {
  const used = new Set(), out = [];
  slotsFor(ctx.store.state, date).forEach((slot) => {
    const i = W.exercises.findIndex((x, k) => !used.has(k) && (slot.added ? x.added && x.storeEx === slot.ex : !x.added && x.planned === slot.planned));
    if (i < 0) { out.push(buildExercise(ctx, slot, date)); return; }
    used.add(i);
    const x = W.exercises[i];
    if (worked(x) || x.ex === slot.ex) out.push(x);
    else out.push({ ...buildExercise(ctx, slot, date), open: x.open });
  });
  W.exercises.forEach((x, k) => { if (!used.has(k) && worked(x)) out.push(x); });
  if (!out.some((x) => x.open)) { const first = out.find((x) => !complete(x)); if (first) first.open = true; }
  W.exercises = out;
}

function newWorkout(ctx, date) {
  const exercises = slotsFor(ctx.store.state, date).map((slot) => buildExercise(ctx, slot, date));
  const first = exercises.find((x) => !complete(x));
  if (first) first.open = true;
  return { date, startedAt: Date.now(), exercises };
}

// ---------- rendering ----------
const kgLabel = (x) => (x.kind === "bodyweight" || x.kind === "band" ? "+kg" : "kg");

function setRowHtml(S, x, i, t, j, warm) {
  const st = ctxSettings(S), timed = timedKind(x.kind);
  const showRir = !warm && !timed && st.showRir && x.rirTarget != null && x.hasRirCol;
  const showPt = !warm && !timed && st.showPartials;
  const cls = ["set-row", warm ? "warmup" : "", showRir ? "rir" : "", showPt ? "pt" : "", timed ? "one" : "", t.done ? "done" : ""].filter(Boolean).join(" ");
  const id = `data-i="${i}" data-j="${j}"${warm ? ' data-w="1"' : ""}`;
  const label = `${esc(x.ex)} ${warm ? "warm-up " : ""}set ${j + 1}`;
  let cells;
  if (timed) {
    cells = `<input type="number" inputmode="decimal" min="0" step="${x.kind === "cardio" ? "0.5" : "1"}" ${id} data-f="s" value="${esc(t.s)}" placeholder="${x.kind === "cardio" ? "min" : "sec"}" aria-label="${label} ${x.kind === "cardio" ? "minutes" : "seconds"}">`;
  } else {
    cells = `<input type="number" inputmode="decimal" min="0" step="0.5" ${id} data-f="kg" value="${esc(t.kg)}" placeholder="${kgLabel(x)}" aria-label="${label} kg">
      <input type="number" inputmode="numeric" min="0" step="1" ${id} data-f="r" value="${esc(t.r)}" placeholder="reps" aria-label="${label} reps">`;
    if (showRir) cells += `<select ${id} data-f="rir" aria-label="${label} reps in reserve"><option value="">–</option>${[0, 1, 2, 3, 4, 5].map((n) => `<option${String(t.rir) === String(n) ? " selected" : ""}>${n}</option>`).join("")}</select>`;
    if (showPt) cells += `<input type="number" inputmode="numeric" min="0" step="1" ${id} data-f="pt" value="${esc(t.pt)}" placeholder="part." aria-label="${label} partial reps">`;
  }
  return `<div class="${cls}"><span class="n">${warm ? "W" : j + 1}</span>${cells}<button type="button" class="sx-ok" data-act="done" ${id} aria-pressed="${t.done}" aria-label="${label} done">✓</button></div>`;
}

const ctxSettings = (S) => S.ctx.store.state.settings;

function headHtml(S, x) {
  const st = ctxSettings(S), timed = timedKind(x.kind);
  const showRir = !timed && st.showRir && x.rirTarget != null && x.hasRirCol, showPt = !timed && st.showPartials;
  const cls = ["set-head", showRir ? "rir" : "", showPt ? "pt" : "", timed ? "one" : ""].filter(Boolean).join(" ");
  const cols = timed ? `<span>${x.kind === "cardio" ? "Minutes" : "Seconds"}</span>` : `<span>${kgLabel(x)}</span><span>Reps</span>${showRir ? `<span>RIR</span>` : ""}${showPt ? "<span>Part.</span>" : ""}`;
  return `<div class="${cls}"><span></span>${cols}<span></span></div>`;
}

function platesText(S, x) {
  const kg = num(x.sets[0]?.kg);
  if (!x.plates || !(kg > 0)) return "";
  const st = ctxSettings(S), p = platesFor(kg, st.barKg, st.plates);
  if (!p.perSide.length) return kg <= st.barKg ? "Just the bar" : "";
  return `Per side: ${p.perSide.map(kgStr).join(" + ")}${p.remainder > 0.01 ? ` (${kgStr(p.remainder)} kg short)` : ""}`;
}

// "4 sets · 62.5 kg × 8, 8, 7, 7" for the collapsed card.
function summaryText(x) {
  const done = x.sets.filter((t) => t.done);
  if (!done.length) return x.display;
  if (timedKind(x.kind)) return `${plural(done.length, "set")} · ${done.map((t) => (x.kind === "cardio" ? `${t.s} min` : `${t.s} s`)).join(", ")}`;
  const kgs = [...new Set(done.map((t) => t.kg))];
  const reps = done.map((t) => t.r || 0).join(", ");
  return `${plural(done.length, "set")} · ${kgs.length === 1 && num(kgs[0]) > 0 ? `${kgStr(kgs[0])} kg × ${reps}` : kgs.length === 1 ? `${reps} reps` : done.map((t) => `${num(t.kg) > 0 ? kgStr(t.kg) + " × " : ""}${t.r || 0}`).join(", ")}`;
}

function cardHtml(S, x, i) {
  const done = complete(x), count = x.sets.filter((t) => t.done).length;
  const badges = [x.deload ? `<span class="badge deload">Deload</span>` : "", x.ex !== x.orig ? `<span class="badge">Swapped</span>` : "", x.added ? `<span class="badge">Added</span>` : ""].join(" ");
  const head = `<div class="sx-top">
    <button type="button" class="sx-title" data-act="toggle" data-i="${i}" aria-expanded="${x.open}">
      <span><b>${esc(x.ex)}</b> ${badges}${done ? ' <span class="sx-tick">✓</span>' : ""}</span>
      <span class="muted">${esc(x.open ? x.display : summaryText(x))}</span></button>
    <button type="button" class="icon-btn" data-act="guide" data-i="${i}" aria-label="Form guide for ${esc(x.ex)}">?</button></div>`;
  if (!x.open) return `<section class="sx${done ? " finished" : ""}" data-card="${i}">${head}</section>`;
  const warm = x.warm.length ? `<div class="sx-warm">
      <button type="button" class="link" data-act="warm" data-i="${i}" aria-expanded="${x.warmOpen}">${x.warmOpen ? "Hide" : "Show"} warm-up · ${plural(x.warm.length, "set")}</button>
      ${x.warmOpen ? x.warm.map((t, j) => setRowHtml(S, x, i, t, j, true)).join("") : ""}</div>` : "";
  const plates = platesText(S, x);
  return `<section class="sx open${done ? " finished" : ""}" data-card="${i}">${head}
    <p class="sx-reason">${esc(x.reason)}</p>${warm}${headHtml(S, x)}
    ${x.sets.map((t, j) => setRowHtml(S, x, i, t, j, false) + (j === 0 ? `<p class="sx-plates" data-plates="${i}"${plates ? "" : " hidden"}>${esc(plates)}</p>` : "")).join("")}
    <div class="sx-actions"><button type="button" class="btn small ghost" data-act="addset" data-i="${i}">+ Set</button>
      ${x.sets.length > 1 ? `<button type="button" class="btn small ghost" data-act="rmset" data-i="${i}" aria-label="Remove last set">− Set</button>` : ""}
      <span class="muted">${count} of ${x.sets.length} done</span><span class="spacer"></span>
      <button type="button" class="btn small ghost" data-act="swap" data-i="${i}">Swap</button></div>
    <label class="vh" for="sx-note-${i}">Note for ${esc(x.ex)}</label>
    <input class="sx-note" id="sx-note-${i}" data-i="${i}" data-f="note" value="${esc(x.note)}" placeholder="Note for this exercise" autocomplete="off">
  </section>`;
}

// ---------- the workout ----------
export function openSession(ctx, date) {
  if (active) return active.dialog;
  const store = ctx.store;
  const draft = store.draft.get();
  if (draft && draft.date !== date) {
    confirmAsk(`A workout from ${fmt(draft.date)} is unfinished. Starting a new one discards it.`, { title: "Replace unfinished workout?", ok: "Start new", danger: false })
      .then((ok) => { if (ok) { store.draft.clear(); openSession(ctx, date); } });
    return null;
  }
  const W = draft && Array.isArray(draft.exercises) ? { date, startedAt: draft.startedAt || Date.now(), exercises: draft.exercises } : newWorkout(ctx, date);
  if (draft && Array.isArray(draft.exercises)) reconcile(ctx, W, date);
  const S = { ctx, W };
  const day = dayTemplate(store.state, date), week = cycleWeek(store.state.settings.cycle, date);
  const block = week.enabled && !week.beforeStart && week.week ? (week.deload ? `<span class="badge deload">Deload week</span>` : `<span class="badge acc">${esc(week.label)} · RIR ${week.rir}</span>`) : "";

  const d = openDialog({
    className: "full sess", title: day.name, kicker: fmt(date), closeLabel: "Close (keeps your workout)",
    body: `<div class="sess-inner">
      <div class="sess-bar"><span class="sess-time num-tab" id="sess-time">0:00</span>${block}<span class="muted" id="sess-prog"></span><span class="spacer"></span>
        <button type="button" class="btn small" data-act="finish">Finish</button></div>
      <div id="sess-list"></div>
      <div class="sess-foot"><button type="button" class="btn ghost wide" data-act="addex">Add exercise</button>
        <button type="button" class="btn danger wide" data-act="discard">Discard workout</button></div></div>`,
    onClose: () => { clearInterval(timerId); document.removeEventListener("visibilitychange", onVis); releaseLock(); active = null; notify(); }
  });
  active = d;
  const q = (sel) => d.body.querySelector(sel);

  // Persist after every change.
  let dirty = !!draft;
  const save = () => { dirty = true; store.draft.set({ date, startedAt: W.startedAt, exercises: W.exercises }); notify(); };
  const progress = () => { q("#sess-prog").textContent = `${W.exercises.filter(complete).length} of ${W.exercises.length} exercises`; };
  const renderList = () => {
    q("#sess-list").innerHTML = W.exercises.map((x, i) => cardHtml(S, x, i)).join("") || `<p class="empty">No exercises yet. Add one below.</p>`;
    progress();
  };
  const tickTime = () => {
    const sec = Math.max(0, Math.floor((Date.now() - W.startedAt) / 1000)), m = Math.floor(sec / 60);
    q("#sess-time").textContent = m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}` : `${m}:${String(sec % 60).padStart(2, "0")}`;
  };
  const timerId = setInterval(tickTime, 1000);
  tickTime(); renderList();

  // Keep the screen awake while the workout is open.
  let lock = null;
  const getLock = async () => { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request("screen"); } catch (e) { /* ignore */ } };
  const releaseLock = () => { try { lock?.release(); } catch (e) { /* ignore */ } lock = null; };
  const onVis = () => { if (!document.hidden) getLock(); };
  document.addEventListener("visibilitychange", onVis);
  getLock();

  const row = (el) => {
    const x = W.exercises[Number(el.dataset.i)], j = Number(el.dataset.j);
    return { x, t: el.dataset.w ? x.warm[j] : x.sets[j], j, warm: !!el.dataset.w };
  };
  const focusSet = (i, j) => {
    const x = W.exercises[i], f = timedKind(x.kind) ? "s" : x.kind === "weight" ? "kg" : "r";
    const el = q(`[data-card="${i}"] [data-i="${i}"][data-j="${j}"][data-f="${f}"]:not([data-w])`);
    if (el) { el.focus(); try { el.select?.(); } catch (e) { /* ignore */ } }
  };

  // ✓ pressed on a set.
  function toggleDone(btn) {
    const { x, t, j, warm } = row(btn), i = Number(btn.dataset.i);
    const wasComplete = complete(x);
    t.done = !t.done; t.touched = true;
    const nowComplete = complete(x);
    save();
    if (t.done && !warm && ctxSettings(S).rest.auto && x.rest > 0 && !W.exercises.every(complete)) startRest(x.rest, `${x.ex} · set ${j + 1}`);
    if (nowComplete !== wasComplete && !warm) {
      if (nowComplete) { x.open = false; const next = W.exercises.find((y) => !complete(y)); if (next) next.open = true; }
      renderList();
      const next = W.exercises.findIndex((y, k) => k >= i && y.open && !complete(y));
      const card = q(`[data-card="${next >= 0 ? next : i}"]`);
      card?.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    const rowEl = btn.closest(".set-row");
    rowEl.classList.toggle("done", t.done);
    btn.setAttribute("aria-pressed", String(t.done));
    if (t.done && !warm) {
      const nextJ = x.sets.findIndex((s, k) => k > j && !s.done);
      if (nextJ >= 0) focusSet(i, nextJ);
    }
    updateCount(i);
  }
  function updateCount(i) {
    const x = W.exercises[i], c = q(`[data-card="${i}"] .sx-actions > .muted`);
    if (c) c.textContent = `${x.sets.filter((t) => t.done).length} of ${x.sets.length} done`;
    progress();
  }

  // Typing in a field: update the model only, never re-render.
  on(d.body, "input", "[data-f]", (e, el) => {
    const f = el.dataset.f;
    if (f === "note") { W.exercises[Number(el.dataset.i)].note = el.value; save(); return; }
    const { x, t, j, warm } = row(el);
    t[f] = el.value; t.touched = true;
    if (!warm && j === 0 && f === "kg") {
      const p = q(`[data-plates="${el.dataset.i}"]`), txt = platesText(S, x);
      if (p) { p.textContent = txt; p.hidden = !txt; }
    }
    save();
  });
  on(d.body, "change", "select[data-f]", (e, el) => { const { t } = row(el); t.rir = el.value; t.touched = true; save(); });

  async function swapExercise(i) {
    const x = W.exercises[i];
    const name = await pickExercise({ title: "Swap for this workout", current: x.ex, suggest: x.slot.alts || [] });
    if (name) applySwap(i, name);
  }
  function applySwap(i, name) {
    const x = W.exercises[i];
    if (name === x.ex) return;
    const touched = x.sets.some((t) => t.done || t.touched);
    if (touched) { x.ex = name; x.kind = kindOf(name); }
    else { const keep = { open: x.open, orig: x.orig, planned: x.planned, added: x.added, storeEx: x.storeEx, note: x.note, warmOpen: x.warmOpen }; Object.assign(x, buildExercise(ctx, { ...x.slot, ex: name }, date), keep, { slot: x.slot }); }
    store.update((s) => {
      const dd = (s.days[date] = Object.assign(s.days[date] || {}, { date }));
      if (x.added) { const a = (dd.added || []).find((it) => it.ex === x.storeEx); if (a) a.ex = name; x.storeEx = name; }
      else { dd.swaps = { ...(dd.swaps || {}) }; if (name === x.orig) delete dd.swaps[x.planned]; else dd.swaps[x.planned] = name; }
    });
    save(); renderList();
  }

  async function addExercise() {
    const name = await pickExercise({ title: "Add exercise" });
    if (!name) return;
    const slot = { ...parseSlot(defaultSlot(name)), index: W.exercises.length, planned: name, swapped: false, added: true, follows: false };
    const x = buildExercise(ctx, slot, date);
    W.exercises.forEach((y) => { if (!complete(y)) y.open = false; });
    x.open = true;
    W.exercises.push(x);
    store.update((s) => { const dd = (s.days[date] = Object.assign(s.days[date] || {}, { date })); dd.added = [...(dd.added || []), defaultSlot(name)]; });
    save(); renderList();
    q(`[data-card="${W.exercises.length - 1}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  // Clean one set for saving, or null when nothing was performed.
  function cleanSetFor(x, t, warm) {
    let out;
    if (x.kind === "cardio") { const sec = Math.round(num(t.s) * 60); out = sec > 0 ? { kg: 0, r: 0, sec } : null; }
    else if (x.kind === "time") { const sec = Math.round(num(t.s)); out = sec > 0 ? { kg: 0, r: 0, sec } : null; }
    else { const r = Math.round(num(t.r)); out = r > 0 ? { kg: num(t.kg), r } : null; }
    if (!out) return null;
    if (!warm && t.rir !== "" && isNum(t.rir)) out.rir = Number(t.rir);
    if (!warm && isNum(t.pt) && num(t.pt) > 0) out.partials = Math.round(num(t.pt));
    if (warm) out.warmup = true;
    return out;
  }

  // Lifts to save: only done sets, or every entered set when `all`.
  function collectLifts(all) {
    const ts = Date.now();
    return W.exercises.map((x, k) => {
      const pick = (t) => all ? (t.touched || t.done) : t.done;
      const sets = [...x.warm.filter((t) => t.done).map((t) => cleanSetFor(x, t, true)), ...x.sets.filter(pick).map((t) => cleanSetFor(x, t, false))].filter(Boolean);
      if (!sets.some((s) => !s.warmup)) return null;
      const lift = { id: uid(), ex: x.ex, date, ts: ts + k, sets };
      if (x.note.trim()) lift.note = x.note.trim();
      if (x.ex !== x.orig) lift.swappedFrom = x.orig;
      if (x.deload) lift.deload = true;
      return lift;
    }).filter(Boolean);
  }

  async function finish() {
    let lifts = collectLifts(false);
    if (!lifts.length) {
      const entered = collectLifts(true);
      if (entered.length) {
        const ok = await confirmAsk(`No sets are ticked. Save the ${plural(sum(entered, (l) => l.sets.length), "set")} you entered as done?`, { title: "Save entered sets?", ok: "Save them", cancel: "Keep editing", danger: false });
        if (!ok) return;
        lifts = entered;
      } else {
        const ok = await confirmAsk("Nothing has been logged yet. Finish without saving anything?", { title: "Finish workout", ok: "Finish", danger: false });
        if (!ok) return;
        store.draft.clear(); d.close();
        return;
      }
    }
    const before = prMap(store.state.lifts);
    const duration = Date.now() - W.startedAt;
    store.update((s) => {
      s.lifts.push(...lifts);
      const dd = (s.days[date] = Object.assign(s.days[date] || {}, { date }));
      dd.session = true;
    });
    store.draft.clear();
    const after = prMap(store.state.lifts);
    const prs = lifts.filter((l) => after.has(l.id) && !before.has(l.id));
    stopRest();
    d.close();
    showSummary(lifts, prs, duration);
  }

  function showSummary(lifts, prs, duration) {
    const working = lifts.flatMap((l) => workingSets(l));
    const volume = sum(working, (s) => num(s.kg) * num(s.r)), min = Math.max(1, Math.round(duration / 60000));
    const tile = (k, v) => `<div class="stat"><span class="k">${k}</span><b>${v}</b></div>`;
    const dlg = openDialog({
      title: "Workout saved", kicker: fmt(date),
      body: `<div class="stats">${tile("Duration", `${min} min`)}${tile("Exercises", lifts.length)}${tile("Working sets", working.length)}${tile("Volume", `${Math.round(volume).toLocaleString()} kg`)}</div>
        ${prs.length ? `<div class="note ok"><b>New personal records</b>${prs.map((l) => esc(l.ex)).join(", ")}</div>` : ""}
        <div class="dlg-actions"><button type="button" class="btn" data-close>Done</button></div>`
    });
    dlg.body.querySelector("[data-close]").focus();
    toast("Workout saved");
  }

  on(d.dialog, "click", "[data-act]", (e, b) => {
    const a = b.dataset.act, i = Number(b.dataset.i);
    if (a === "toggle") { const x = W.exercises[i]; x.open = !x.open; save(); renderList(); }
    else if (a === "done") toggleDone(b);
    else if (a === "warm") { W.exercises[i].warmOpen = !W.exercises[i].warmOpen; save(); renderList(); }
    else if (a === "addset") {
      const x = W.exercises[i], last = x.sets[x.sets.length - 1];
      x.sets.push(last ? blankSet({ kg: last.kg, r: last.r, rir: last.rir, pt: last.pt, s: last.s }) : blankSet());
      save(); renderList(); focusSet(i, x.sets.length - 1);
    }
    else if (a === "rmset") { const x = W.exercises[i]; if (x.sets.length > 1) { x.sets.pop(); save(); renderList(); } }
    else if (a === "guide") {
      const x = W.exercises[i];
      openGuide(x.ex, { prescription: x.display, swapLabel: "Swap", onSwap: (name) => applySwap(i, name) });
    }
    else if (a === "swap") swapExercise(i);
    else if (a === "addex") addExercise();
    else if (a === "finish") finish();
    else if (a === "discard") confirmAsk("Discard this workout? Everything entered so far is lost.", { title: "Discard workout", ok: "Discard" }).then((ok) => { if (ok) { store.draft.clear(); d.close(); } });
  });
  return d;
}
