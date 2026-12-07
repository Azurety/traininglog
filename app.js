// Training Log: all data is kept in this browser's localStorage.
(() => {
  "use strict";
  const KEY = "trainingLog.v1";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fmt = (s) => parse(s).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const one = (v) => Number(v).toFixed(1);
  const int = (v) => Math.round(v).toLocaleString();
  const isNum = (v) => v != null && v !== "" && Number.isFinite(Number(v));
  const e1rm = (kg, r) => (kg > 0 && r > 0 ? kg * (1 + r / 30) : 0);
  const signed = (v, digits = 1) => (v > 0 ? "+" : "") + Number(v).toFixed(digits);

  // ---------- storage ----------
  let S = { days: {}, lifts: [], body: [], notes: {} };
  function load() {
    try {
      const j = JSON.parse(localStorage.getItem(KEY) || "{}");
      S = {
        days: j.days || {},
        lifts: Array.isArray(j.lifts) ? j.lifts.filter((l) => l && l.ex && l.date) : [],
        body: Array.isArray(j.body) ? j.body.filter((b) => b && b.date) : [],
        notes: j.notes || {}
      };
    } catch (e) { /* keep empty */ }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { alertMsg("Couldn't save on this device."); }
  }
  function alertMsg(t) { $("backup-msg").textContent = t; }

  // ---------- plan helpers ----------
  const planFor = (dateStr) => PLAN.days[parse(dateStr).getDay()];
  function needs(dateStr) {
    const w = parse(dateStr).getDay();
    return { walk: w >= 1 && w <= 5, rope: true, session: w !== 0 };
  }
  function status(dateStr) {
    const d = S.days[dateStr] || {}, n = needs(dateStr);
    const req = Object.keys(n).filter((k) => n[k]);
    const got = req.filter((k) => d[k]).length;
    return got === req.length ? "done" : got ? "part" : "none";
  }
  function streak() {
    let d = new Date(), n = 0;
    if (status(ymd(d)) !== "done") d = addDays(d, -1);
    while (status(ymd(d)) === "done") { n++; d = addDays(d, -1); }
    return n;
  }
  function findPlanned(name) {
    for (const p of Object.values(PLAN.days)) {
      const e = p.exercises.find((x) => x.name === name);
      if (e) return e;
    }
    return null;
  }
  function allExercises() {
    const list = [];
    Object.values(PLAN.days).forEach((p) => p.exercises.forEach((e) => {
      if (!e.timed && !list.includes(e.name)) list.push(e.name);
    }));
    (PLAN.extraExercises || []).forEach((e) => { if (!list.includes(e)) list.push(e); });
    S.lifts.forEach((l) => { if (!list.includes(l.ex)) list.push(l.ex); });
    return list;
  }
  function guideFor(name) {
    if (typeof GUIDES === "object" && GUIDES && GUIDES[name]) return GUIDES[name];
    return {
      pattern: "General form",
      setup: "Start with a weight you can control through the full range of motion.",
      cues: ["Move at a steady tempo and keep the effort in the target muscle.", "Brace your trunk before each rep.", "Stop the set when form starts to change."],
      mistakes: ["Rushing the reps", "Using momentum", "Training through sharp pain"]
    };
  }

  // ---------- lift helpers ----------
  const LIFT_METRICS = {
    e1rm: { unit: "kg", format: (v) => one(v) },
    top: { unit: "kg", format: (v) => one(v) },
    volume: { unit: "kg", format: (v) => int(v) },
    reps: { unit: "reps", format: (v) => int(v) }
  };

  function liftStats(l) {
    let top = 0, volume = 0, reps = 0, best = 0;
    (l.sets || []).forEach((s) => {
      const kg = Number(s.kg) || 0, r = Number(s.r) || 0;
      if (kg > top) top = kg;
      volume += kg * r;
      reps += r;
      best = Math.max(best, e1rm(kg, r));
    });
    return { top, volume, reps, e1rm: best };
  }
  function liftsByName(ex) {
    return S.lifts.filter((l) => l.ex === ex).sort((a, b) => a.date.localeCompare(b.date) || (a.ts || 0) - (b.ts || 0));
  }
  function lastLiftFor(ex, date) {
    const today = ymd(new Date()), upto = date || today, rows = liftsByName(ex);
    // For a backfilled date, show the session before it. For today, a session
    // already logged today is useful to repeat.
    return (upto === today ? rows.filter((l) => l.date <= upto) : rows.filter((l) => l.date < upto)).at(-1) || null;
  }
  function liftSeries(ex) {
    const byDate = new Map();
    liftsByName(ex).forEach((l) => {
      const st = liftStats(l);
      const cur = byDate.get(l.date) || { date: l.date, e1rm: 0, top: 0, volume: 0, reps: 0 };
      cur.e1rm = Math.max(cur.e1rm, st.e1rm);
      cur.top = Math.max(cur.top, st.top);
      cur.volume += st.volume;
      cur.reps += st.reps;
      byDate.set(l.date, cur);
    });
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
  function liftPrMap() {
    const best = new Map(), prs = new Set();
    [...S.lifts].sort((a, b) => a.date.localeCompare(b.date) || (a.ts || 0) - (b.ts || 0)).forEach((l) => {
      const v = liftStats(l).e1rm;
      if (v <= 0) return;
      const prev = best.get(l.ex) || 0;
      if (prev > 0 && v > prev + 0.005) prs.add(l.id);
      if (v > prev) best.set(l.ex, v);
    });
    return prs;
  }

  // ---------- generic chart ----------
  function drawSeries(svg, pts, opts = {}) {
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    const empty = opts.empty || "Not enough data yet";
    if (!pts || pts.length < 2) {
      svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity=".55" font-size="14">${esc(empty)}</text>`;
      svg.setAttribute("aria-label", empty);
      return;
    }

    const L = 46, R = 16, T = 16, B = 26;
    const t0 = parse(pts[0].date), t1 = parse(pts.at(-1).date), span = Math.max(1, t1 - t0);
    let lo = Math.min(...pts.map((p) => p.value)), hi = Math.max(...pts.map((p) => p.value));
    if (lo === hi) { lo -= 1; hi += 1; }
    else { const padV = Math.max((hi - lo) * 0.18, opts.minPad ?? 0.5); lo -= padV; hi += padV; }
    const x = (d) => L + ((parse(d) - t0) / span) * (W - L - R);
    const y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    const valFmt = opts.format || ((v) => one(v));
    const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
    const coords = pts.map((p) => [x(p.date), y(p.value)]);

    svg.innerHTML =
      ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".12"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${esc(valFmt(v))}</text>`).join("") +
      `<polygon fill="var(--acc)" opacity=".08" points="${coords.map((c) => c.join(",")).join(" ")} ${coords.at(-1)[0]},${H - B} ${coords[0][0]},${H - B}"/>` +
      `<polyline fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${coords.map((c) => c.join(",")).join(" ")}"/>` +
      pts.map((p, i) => `<circle cx="${coords[i][0]}" cy="${coords[i][1]}" r="${i === pts.length - 1 ? 5 : 3.5}" fill="var(--acc)"><title>${esc(fmt(p.date))}: ${esc(valFmt(p.value))}</title></circle>`).join("") +
      `<text x="${Math.min(W - R, coords.at(-1)[0] + 4)}" y="${Math.max(T + 12, coords.at(-1)[1] - 10)}" text-anchor="end" font-size="12" font-weight="700" fill="currentColor">${esc(valFmt(pts.at(-1).value))}</text>` +
      (W > 380 ? `<text x="${L}" y="${H - 6}" font-size="12" fill="currentColor" opacity=".6">${esc(fmt(pts[0].date))}</text><text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${esc(fmt(pts.at(-1).date))}</text>` : "");

    svg.setAttribute("aria-label", opts.aria || `${opts.label || "Trend"}: ${valFmt(pts[0].value)} on ${fmt(pts[0].date)}, ${valFmt(pts.at(-1).value)} on ${fmt(pts.at(-1).date)}`);
  }

  // ---------- render: header, today ----------
  let sel = ymd(new Date());
  let weekOffset = 0;

  function renderHero() {
    const t = new Date(), mon = addDays(t, -((t.getDay() + 6) % 7));
    let done = 0;
    $("week").innerHTML = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(mon, i), k = ymd(d), st = status(k);
      if (st === "done") done++;
      const state = st === "done" ? " complete" : st === "part" ? " partly complete" : "";
      return `<button class="wd ${st} ${k === ymd(t) ? "today" : ""}" data-day="${k}"${k === ymd(t) ? ' aria-current="date"' : ""}>${DN[d.getDay()]} <b>${d.getDate()}</b>${state ? `<span class="vh">${state}</span>` : ""}</button>`;
    }).join("");
    const s = streak();
    $("streak-n").textContent = s;
    $("streak-t").textContent = "day streak";
    $("week-t").textContent = `${done} of 7 days complete this week`;
    $("today-label").textContent = fmt(ymd(t));
    $("review-cta").hidden = t.getDay() !== 0;
  }

  function renderToday() {
    const d = S.days[sel] || {}, n = needs(sel), p = planFor(sel);
    $("day-pick").value = sel;
    $("day-title").textContent = (sel === ymd(new Date()) ? "Today · " : "") + fmt(sel);
    const items = [];
    if (n.walk) items.push(["walk", "Lunch walk", `${PLAN.walkMinutes} minutes`]);
    items.push(["rope", "Jump rope", `Weighted rope, ${PLAN.ropeMinimum} skips minimum`]);
    if (n.session) items.push(["session", p.name, p.gym ? "Start with 10 min StairMaster or treadmill" : (p.note || "")]);
    $("checks").innerHTML = items.map(([k, t, sub]) => `
      <div class="chk">
        <input type="checkbox" id="chk-${k}" data-k="${k}" ${d[k] ? "checked" : ""}>
        <label class="t" for="chk-${k}"><b>${esc(t)}</b><span class="muted">${esc(sub)}</span></label>
        ${k === "rope" ? `<input class="num" type="number" inputmode="numeric" min="0" step="10" data-c="rope" value="${esc(d.ropeCount ?? "")}" placeholder="${PLAN.ropeMinimum}" aria-label="Skips"><button type="button" class="chk-guide" data-guide="Jump rope" aria-label="Jump rope form guide">?</button>` : ""}
      </div>`).join("");
    $("plan-title").textContent = p.exercises.length ? p.name : "";
    $("plan-note").textContent = p.exercises.length ? "Tap an exercise to log it. The ? shows form cues." : (p.note || "");
    $("plan-list").innerHTML = p.exercises.map((e) => `
      <li>
        <button class="plan-log" data-ex="${esc(e.name)}" ${e.timed ? "disabled" : ""}><span>${esc(e.name)}</span><span class="sr">${e.sets} × ${esc(e.reps)}</span></button>
        <button class="guide" data-guide="${esc(e.name)}" aria-label="Form guide for ${esc(e.name)}">?</button>
      </li>`).join("");
  }

  // ---------- render: lifts ----------
  function renderExOptions() {
    const todays = planFor(ymd(new Date())).exercises.filter((e) => !e.timed).map((e) => e.name);
    const all = allExercises().filter((e) => !todays.includes(e));
    const cur = $("ex").value;
    $("ex").innerHTML =
      (todays.length ? `<optgroup label="Today">${todays.map((e) => `<option>${esc(e)}</option>`).join("")}</optgroup>` : "") +
      `<optgroup label="All exercises">${all.map((e) => `<option>${esc(e)}</option>`).join("")}</optgroup>`;
    if (cur) $("ex").value = cur;
    if (!$("ex").value && $("ex").options.length) $("ex").selectedIndex = 0;
  }
  function renderLast() {
    const ex = $("ex").value, l = lastLiftFor(ex, $("l-date").value);
    $("last").textContent = l
      ? `Last time (${fmt(l.date)}): ` + l.sets.map((s) => `${s.kg} kg × ${s.r}`).join(", ")
      : "No previous sets for this exercise yet.";
  }
  function setRow(kg = "", r = "") {
    const i = $("sets").children.length + 1, el = document.createElement("div");
    el.className = "set";
    el.innerHTML = `<span class="muted">${i}</span><input type="number" inputmode="decimal" step="0.5" aria-label="Weight kg" value="${esc(kg)}"><input type="number" inputmode="numeric" aria-label="Reps" value="${esc(r)}"><button class="x" aria-label="Remove set">×</button>`;
    $("sets").appendChild(el);
  }
  function resetSets() {
    $("sets").innerHTML = "";
    const ex = $("ex").value, l = lastLiftFor(ex, $("l-date").value);
    const planned = findPlanned(ex);
    const n = l ? Math.max(1, l.sets.length) : (planned ? planned.sets : 3);
    for (let i = 0; i < n; i++) setRow(l && l.sets[i] ? l.sets[i].kg : "", l && l.sets[i] ? l.sets[i].r : "");
  }
  function renderLiftLog() {
    const prs = liftPrMap();
    const only = $("hist-only").checked;
    let rows = [...S.lifts].sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
    if (only) rows = rows.filter((l) => l.ex === $("ex").value);
    rows = rows.slice(0, 40);
    $("lift-log").innerHTML = rows.map((l) => `
      <li><span><b>${esc(l.ex)}</b>${prs.has(l.id) ? ' <span class="pr">PR</span>' : ""}<br><span class="muted">${l.sets.map((s) => esc(s.kg) + "×" + esc(s.r)).join(" · ")}</span></span>
      <span class="d">${esc(fmt(l.date))}<button class="del" data-lift="${esc(l.id)}" aria-label="Delete">×</button></span></li>`).join("") ||
      `<li class="muted">${only ? "No lifts logged for this exercise yet." : "Your saved lifts will show here."}</li>`;
  }
  function drawLift() {
    const ex = $("ex").value;
    if (!ex) return;
    const metric = $("lift-metric").value in LIFT_METRICS ? $("lift-metric").value : "e1rm";
    const cfg = LIFT_METRICS[metric];
    const series = liftSeries(ex);
    const pts = series.map((p) => ({ date: p.date, value: p[metric] }));

    let best = null;
    liftsByName(ex).forEach((l) => {
      const v = liftStats(l).e1rm;
      if (v > (best ? best.v : 0)) best = { v, date: l.date };
    });
    $("lift-pr").textContent = best
      ? `Best e1RM ${one(best.v)} kg · ${fmt(best.date)}`
      : "No loaded sets yet. Log a weight above 0 kg to start the trend.";

    let empty = "Log two sessions to see a trend";
    if (pts.length === 1) empty = "One session logged — log another to see the trend";
    if (pts.length && pts.every((p) => p.value <= 0) && metric !== "reps") empty = "No loaded sets for this metric — try Total reps";
    drawSeries($("lift-chart"), pts, {
      format: cfg.format,
      empty,
      label: `${$("ex").value} ${$("lift-metric").selectedOptions[0].textContent}`,
      aria: `${ex} progress`
    });

    if (!series.length) {
      $("lift-trend").textContent = "No sessions for this exercise yet.";
    } else if (series.length === 1) {
      $("lift-trend").textContent = `First session on ${fmt(series[0].date)}.`;
    } else {
      const diff = series.at(-1)[metric] - series[0][metric];
      const arrow = diff > 0.0001 ? "▲" : diff < -0.0001 ? "▼" : "→";
      $("lift-trend").textContent = `${arrow} ${signed(diff)} ${cfg.unit} since ${fmt(series[0].date)} · ${series.length} sessions`;
    }
  }

  // ---------- render: body ----------
  const METRIC_LABEL = { kg: "kg", waist: "cm", fat: "%", muscle: "kg", visceral: "" };
  function renderBody() {
    const b = [...S.body].sort((a, c) => (a.date < c.date ? 1 : -1));
    $("body-log").innerHTML = b.slice(0, 30).map((x) => {
      const bits = [isNum(x.fat) ? `fat ${esc(x.fat)}%` : "", isNum(x.muscle) ? `muscle ${esc(x.muscle)} kg` : "", isNum(x.visceral) ? `visceral ${esc(x.visceral)}` : "", isNum(x.waist) ? `waist ${esc(x.waist)} cm` : ""].filter(Boolean).join(" · ");
      return `<li><span>${isNum(x.kg) ? `<b>${esc(x.kg)} kg</b>` : `<b class="muted">No weight</b>`}<br><span class="muted">${bits || "No other measurements"}</span></span>
        <span class="d">${esc(fmt(x.date))}<button class="del" data-body="${esc(x.date)}" aria-label="Delete">×</button></span></li>`;
    }).join("") || `<li class="muted">No entries yet. Log your first weigh-in above.</li>`;
    drawBody();
  }
  function drawBody() {
    const m = $("metric").value;
    const label = $("metric").selectedOptions[0].textContent;
    const pts = S.body
      .filter((x) => isNum(x[m]))
      .sort((a, c) => (a.date < c.date ? -1 : 1))
      .map((x) => ({ date: x.date, value: Number(x[m]) }));
    drawSeries($("chart"), pts, {
      format: (v) => one(v),
      empty: "The trend appears after two entries",
      label,
      aria: `${label} trend`
    });
  }
  const BODY_IDS = { kg: "b-kg", waist: "b-waist", fat: "b-fat", muscle: "b-muscle", visceral: "b-visceral" };
  function fillBody(date) {
    const e = S.body.find((x) => x.date === date);
    for (const k in BODY_IDS) {
      const v = e && e[k] != null ? e[k] : "";
      $(BODY_IDS[k]).value = v;
    }
  }

  // ---------- render: weekly review ----------
  function mondayThisWeek() {
    const t = new Date();
    return addDays(t, -((t.getDay() + 6) % 7));
  }
  const weekStartStr = (offset = 0) => ymd(addDays(mondayThisWeek(), offset * 7));

  function renderWeek() {
    const startStr = weekStartStr(weekOffset);
    const start = parse(startStr);
    const endStr = ymd(addDays(start, 6));
    const today = ymd(new Date());
    const dayRows = Array.from({ length: 7 }, (_, i) => {
      const date = ymd(addDays(start, i));
      return {
        date,
        future: date > today,
        data: S.days[date] || {},
        plan: planFor(date),
        n: needs(date),
        st: status(date),
        day: parse(date).getDate()
      };
    });
    const active = dayRows.filter((x) => !x.future);
    const doneDays = active.filter((x) => x.st === "done").length;
    const denomDays = weekOffset === 0 ? Math.max(active.length, 1) : 7;
    const pct = Math.max(0, Math.min(100, Math.round((doneDays / denomDays) * 100)));

    const sessionReq = active.filter((x) => x.n.session).length;
    const sessionDone = active.filter((x) => x.n.session && x.data.session).length;
    const walkReq = active.filter((x) => x.n.walk).length;
    const walkDone = active.filter((x) => x.n.walk && x.data.walk).length;
    const ropeDays = active.filter((x) => x.data.rope).length;
    const ropeTotal = active.reduce((n, x) => n + (Number(x.data.ropeCount) || 0), 0);

    const liftRows = S.lifts
      .filter((l) => l.date >= startStr && l.date <= endStr)
      .sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
    const liftSessions = new Set(liftRows.map((l) => l.date)).size;
    const volume = liftRows.reduce((n, l) => n + liftStats(l).volume, 0);
    const tonnage = volume >= 1000 ? `${(volume / 1000).toFixed(1)} t` : `${Math.round(volume)} kg`;
    const prs = liftPrMap();
    const prCount = liftRows.filter((l) => prs.has(l.id)).length;

    const bodyWeek = S.body
      .filter((x) => x.date >= startStr && x.date <= endStr && isNum(x.kg))
      .sort((a, b) => a.date.localeCompare(b.date));
    const latestBody = bodyWeek.at(-1) || null;
    const priorBody = S.body
      .filter((x) => x.date < startStr && isNum(x.kg))
      .sort((a, b) => a.date.localeCompare(b.date)).at(-1) || null;
    let weightValue = "—", weightSub = "No weigh-in";
    if (latestBody) {
      if (priorBody) {
        const diff = latestBody.kg - priorBody.kg;
        weightValue = `${diff > 0 ? "+" : ""}${one(diff)} kg`;
        weightSub = `${priorBody.kg} → ${latestBody.kg} kg`;
      } else {
        weightValue = `${latestBody.kg} kg`;
        weightSub = `Latest weigh-in · ${fmt(latestBody.date)}`;
      }
    }

    $("wk-title").textContent = weekOffset === 0 ? "This week" : weekOffset === -1 ? "Last week" : `Week of ${fmt(startStr)}`;
    $("wk-range").textContent = `${fmt(startStr)} – ${fmt(endStr)}`;
    $("wk-next").disabled = weekOffset >= 0;
    $("wk-now").hidden = weekOffset >= 0;

    const stat = (k, value, sub) => `<div class="stat"><span class="k">${esc(k)}</span><b>${value}</b><span class="muted">${esc(sub)}</span></div>`;
    const hasFuture = dayRows.some((x) => x.future);
    $("wk-summary").innerHTML = `
      <div class="stats">
        ${stat("Days complete", `${doneDays}<span class="den">/${denomDays}</span>`, weekOffset === 0 ? "so far this week" : `${pct}% of the week`)}
        ${stat("Sessions", `${sessionDone}<span class="den">/${Math.max(sessionReq, sessionDone)}</span>`, !sessionReq ? "none planned" : hasFuture ? "planned so far" : "planned")}
        ${stat("Cardio", `${walkDone}<span class="den">/${Math.max(walkReq, walkDone)}</span>`, `walks · ${int(ropeTotal)} skips`)}
        ${stat("Lifting", `${liftSessions}`, liftRows.length ? `${liftRows.length} lift${liftRows.length === 1 ? "" : "s"} · ${tonnage}` : "No lifts logged")}
        ${stat("PRs", prCount ? `${prCount}` : "—", prCount ? "new best e1RM" : "None this week")}
        ${stat("Weight", weightValue, weightSub)}
      </div>
      <div class="meter" role="progressbar" aria-label="Days complete" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
      <p class="muted week-pct">${pct}% of ${weekOffset === 0 ? "the days so far" : "the week"} complete${ropeDays ? ` · rope on ${ropeDays} day${ropeDays === 1 ? "" : "s"}` : ""}</p>`;

    $("wk-days").innerHTML = dayRows.map((x) => {
      const bits = [];
      const item = (ok, label) => `<span class="${ok ? "ok" : ""}">${x.future ? "·" : ok ? "✓" : "○"} ${esc(label)}</span>`;
      if (x.n.session) bits.push(item(!!x.data.session, "Session"));
      if (x.n.walk) bits.push(item(!!x.data.walk, "Walk"));
      if (x.n.rope) bits.push(item(!!x.data.rope, x.data.ropeCount ? `Rope ${x.data.ropeCount}` : "Rope"));
      const badge = x.future ? "·" : x.st === "done" ? "✓" : x.st === "part" ? "•" : "—";
      return `<button class="wk-day ${x.st} ${x.date === today ? "today" : ""}" data-day="${x.date}" ${x.future ? "disabled" : ""}>
        <span class="wk-date">${DN[parse(x.date).getDay()]}<b>${x.day}</b></span>
        <span class="wk-main"><b>${esc(x.plan.name)}</b><span class="mini">${bits.join("")}</span></span>
        <span class="wk-badge ${x.future ? "future" : x.st}">${badge}</span>
      </button>`;
    }).join("");

    $("wk-lifts").innerHTML = liftRows.length ? liftRows.map((l) => `
      <li><span><b>${esc(l.ex)}</b>${prs.has(l.id) ? ' <span class="pr">PR</span>' : ""}<br><span class="muted">${l.sets.map((s) => esc(s.kg) + "×" + esc(s.r)).join(" · ")}</span></span>
      <span class="d">${esc(fmt(l.date))}</span></li>`).join("") : `<li class="muted">No lifts logged this week.</li>`;

    $("wk-note").value = S.notes[startStr] || "";
  }

  // ---------- render all ----------
  function renderAll() {
    renderExOptions();
    renderHero();
    renderToday();
    renderLast();
    renderLiftLog();
    drawLift();
    renderBody();
    renderWeek();
  }

  // ---------- tabs ----------
  function showTab(t) {
    document.querySelectorAll(".tabs button").forEach((x) => x.setAttribute("aria-selected", x.dataset.t === t));
    document.querySelectorAll(".pane").forEach((p) => p.classList.toggle("on", p.id === "p-" + t));
    if (t === "body") requestAnimationFrame(drawBody);
    if (t === "lifts") requestAnimationFrame(drawLift);
    if (t === "week") renderWeek();
  }
  document.querySelector(".tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showTab(b.dataset.t); });

  // ---------- guide ----------
  function openGuide(name) {
    const g = guideFor(name), planned = findPlanned(name), dlg = $("guide");
    $("g-title").textContent = name;
    $("g-pattern").textContent = g.pattern || "Form guide";
    $("g-prescription").textContent = planned ? `Plan: ${planned.sets} × ${planned.reps}` : "";
    $("g-setup").textContent = g.setup || "";
    $("g-cues").innerHTML = (g.cues || []).map((x) => `<li>${esc(x)}</li>`).join("");
    $("g-mistakes").innerHTML = (g.mistakes || []).map((x) => `<li>${esc(x)}</li>`).join("");
    $("g-video").href = `https://www.youtube.com/results?search_query=${encodeURIComponent(name + " exercise form")}`;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  }
  $("g-close").addEventListener("click", () => $("guide").close());
  $("guide").addEventListener("click", (e) => { if (e.target === $("guide")) $("guide").close(); });

  // ---------- today events ----------
  $("week").addEventListener("click", (e) => { const b = e.target.closest("[data-day]"); if (b) { sel = b.dataset.day; renderToday(); showTab("today"); } });
  $("day-pick").addEventListener("change", (e) => { if (e.target.value) { sel = e.target.value; renderToday(); } });
  $("checks").addEventListener("click", (e) => {
    const g = e.target.closest("[data-guide]");
    if (g) { e.preventDefault(); e.stopPropagation(); openGuide(g.dataset.guide); }
  });
  $("checks").addEventListener("change", (e) => {
    const t = e.target, d = { ...(S.days[sel] || {}), date: sel };
    if (t.dataset.k) d[t.dataset.k] = t.checked;
    if (t.dataset.c) { const n = parseInt(t.value, 10); d.ropeCount = isNaN(n) ? null : n; if (!isNaN(n) && n >= PLAN.ropeMinimum) d.rope = true; }
    S.days[sel] = d; save(); renderHero(); renderToday(); renderWeek();
  });
  $("plan-list").addEventListener("click", (e) => {
    const g = e.target.closest("[data-guide]");
    if (g) { openGuide(g.dataset.guide); return; }
    const b = e.target.closest("[data-ex]"); if (!b || b.disabled) return;
    const name = b.dataset.ex;
    if (![...$("ex").options].some((o) => o.value === name)) $("ex").add(new Option(name, name));
    $("ex").value = name;
    const today = ymd(new Date());
    $("l-date").value = sel <= today ? sel : today;
    renderLast(); resetSets(); renderLiftLog(); drawLift(); showTab("lifts");
  });

  // ---------- lift events ----------
  $("ex").addEventListener("change", () => {
    $("lift-msg").textContent = "";
    renderLast(); resetSets(); renderLiftLog(); drawLift();
  });
  $("l-date").addEventListener("change", () => { $("lift-msg").textContent = ""; renderLast(); resetSets(); });
  $("lift-metric").addEventListener("change", drawLift);
  $("ex-guide").addEventListener("click", () => openGuide($("ex").value));
  $("hist-only").addEventListener("change", renderLiftLog);
  $("add-set").addEventListener("click", () => {
    const l = $("sets").lastElementChild;
    setRow(l ? l.children[1].value : "", l ? l.children[2].value : "");
  });
  $("sets").addEventListener("click", (e) => {
    if (!e.target.classList.contains("x")) return;
    e.target.parentElement.remove();
    [...$("sets").children].forEach((r, i) => (r.firstElementChild.textContent = i + 1));
  });
  $("save-lift").addEventListener("click", () => {
    const date = $("l-date").value || ymd(new Date());
    const today = ymd(new Date());
    if (date > today) { $("lift-msg").textContent = "Pick today or an earlier date."; return; }
    const sets = [...$("sets").children].map((r) => ({ kg: parseFloat(r.children[1].value), r: parseInt(r.children[2].value, 10) })).filter((s) => !isNaN(s.kg) && !isNaN(s.r));
    if (!sets.length) { $("lift-msg").textContent = "Add at least one set with weight and reps (0 kg for bodyweight)."; return; }
    S.lifts.push({ id: uid(), ex: $("ex").value, date, ts: Date.now(), sets });
    save();
    $("l-date").value = today;
    renderLast(); resetSets(); renderLiftLog(); drawLift(); renderWeek();
    $("lift-msg").textContent = `Saved ${fmt(date)}.`;
    const b = $("save-lift"); b.textContent = "Saved ✓"; setTimeout(() => (b.textContent = "Save lift"), 1500);
  });
  $("lift-log").addEventListener("click", (e) => {
    const id = e.target.dataset.lift; if (!id) return;
    if (!confirm("Delete this lift?")) return;
    S.lifts = S.lifts.filter((l) => l.id !== id); save();
    renderLast(); resetSets(); renderLiftLog(); drawLift(); renderWeek();
  });

  // rest timer
  let tick = null;
  document.querySelector(".timer").addEventListener("click", (e) => {
    const sec = +e.target.dataset.sec; if (!sec) return;
    clearInterval(tick);
    const end = Date.now() + sec * 1000;
    const upd = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      $("timer-n").textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`;
      if (!left) { clearInterval(tick); $("timer-n").textContent = "Go!"; if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
    };
    upd(); tick = setInterval(upd, 250);
  });

  // ---------- body events ----------
  $("b-date").addEventListener("change", () => { fillBody($("b-date").value); $("body-msg").textContent = ""; });
  $("save-body").addEventListener("click", () => {
    const date = $("b-date").value || ymd(new Date()), v = { date };
    if (date > ymd(new Date())) { $("body-msg").textContent = "Pick today or an earlier date."; return; }
    let any = false;
    for (const k in BODY_IDS) { const n = parseFloat($(BODY_IDS[k]).value); v[k] = isNaN(n) ? null : n; if (!isNaN(n)) any = true; }
    if (!any) { $("body-msg").textContent = "Add at least one measurement."; return; }
    S.body = S.body.filter((x) => x.date !== date).concat(v); save();
    $("b-date").value = date;
    fillBody(date); renderBody(); renderWeek();
    $("body-msg").textContent = `Saved ${fmt(date)}.`;
    const b = $("save-body"); b.textContent = "Saved ✓"; setTimeout(() => (b.textContent = "Save"), 1500);
  });
  $("body-log").addEventListener("click", (e) => {
    const d = e.target.dataset.body; if (!d) return;
    if (!confirm("Delete this entry?")) return;
    S.body = S.body.filter((x) => x.date !== d); save();
    if ($("b-date").value === d) fillBody(d);
    renderBody(); renderWeek();
  });
  $("metric").addEventListener("change", drawBody);
  new ResizeObserver(drawBody).observe($("fig"));
  new ResizeObserver(drawLift).observe($("lift-fig"));

  // ---------- weekly review events ----------
  $("wk-prev").addEventListener("click", () => { weekOffset--; renderWeek(); });
  $("wk-next").addEventListener("click", () => { if (weekOffset < 0) { weekOffset++; renderWeek(); } });
  $("wk-now").addEventListener("click", () => { weekOffset = 0; renderWeek(); });
  $("wk-days").addEventListener("click", (e) => {
    const b = e.target.closest("[data-day]"); if (!b || b.disabled) return;
    sel = b.dataset.day; renderToday(); showTab("today");
  });
  $("wk-note").addEventListener("input", (e) => {
    const key = weekStartStr(weekOffset);
    if (e.target.value.trim()) S.notes[key] = e.target.value; else delete S.notes[key];
    save();
  });
  document.querySelectorAll("[data-open-review]").forEach((b) => b.addEventListener("click", () => { weekOffset = 0; showTab("week"); }));

  // ---------- backup ----------
  $("export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `training-backup-${ymd(new Date())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    alertMsg("Backup downloaded.");
  });
  $("import").addEventListener("change", async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || typeof j !== "object") throw new Error("bad backup");
      S.days = { ...S.days, ...(j.days || {}) };
      S.notes = { ...S.notes, ...(j.notes || {}) };
      const ids = new Set(S.lifts.map((l) => l.id));
      (j.lifts || []).forEach((l) => {
        if (!l || !l.ex || !l.date) return;
        const copy = {
          id: l.id || uid(), ex: String(l.ex), date: String(l.date),
          ts: Number(l.ts) || parse(l.date).getTime(),
          sets: (l.sets || []).filter((s) => s && isNum(s.kg) && isNum(s.r)).map((s) => ({ kg: Number(s.kg), r: Number(s.r) }))
        };
        if (!ids.has(copy.id)) { S.lifts.push(copy); ids.add(copy.id); }
      });
      (j.body || []).forEach((b) => {
        if (!b || !b.date) return;
        S.body = S.body.filter((x) => x.date !== b.date).concat({ ...b, date: String(b.date) });
      });
      save(); renderAll(); fillBody($("b-date").value);
      alertMsg("Backup imported and merged.");
    } catch (err) { alertMsg("That file isn't a valid backup."); }
    e.target.value = "";
  });
  $("wipe").addEventListener("click", () => {
    if (!confirm("Delete ALL training data on this phone? Export a backup first if you want to keep it.")) return;
    S = { days: {}, lifts: [], body: [], notes: {} }; weekOffset = 0; save();
    $("b-date").value = ymd(new Date()); $("l-date").value = ymd(new Date());
    fillBody($("b-date").value); renderAll(); resetSets();
    alertMsg("All data deleted.");
  });

  // ---------- start ----------
  load();
  const today = ymd(new Date());
  $("b-date").value = today;
  $("l-date").value = today;
  $("b-date").max = today;
  $("l-date").max = today;
  renderExOptions();
  resetSets();
  renderAll();
  fillBody(today);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
