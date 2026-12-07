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

  // ---------- storage ----------
  let S = { days: {}, lifts: [], body: [] };
  function load() {
    try {
      const j = JSON.parse(localStorage.getItem(KEY) || "{}");
      S = { days: j.days || {}, lifts: j.lifts || [], body: j.body || [] };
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
  function allExercises() {
    const list = [];
    Object.values(PLAN.days).forEach((p) => p.exercises.forEach((e) => { if (!e.timed && !list.includes(e.name)) list.push(e.name); }));
    (PLAN.extraExercises || []).forEach((e) => { if (!list.includes(e)) list.push(e); });
    return list;
  }

  // ---------- render ----------
  let sel = ymd(new Date());

  function renderHero() {
    const t = new Date(), mon = addDays(t, -((t.getDay() + 6) % 7));
    let done = 0;
    $("week").innerHTML = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(mon, i), k = ymd(d), st = status(k);
      if (st === "done") done++;
      return `<button class="wd ${st} ${k === ymd(t) ? "today" : ""}" data-day="${k}" aria-label="${esc(fmt(k))}">${DN[d.getDay()]}<b>${d.getDate()}</b></button>`;
    }).join("");
    const s = streak();
    $("streak-n").textContent = s;
    $("streak-t").textContent = s === 1 ? "day streak" : "day streak";
    $("week-t").textContent = `${done} of 7 days complete this week`;
    $("today-label").textContent = fmt(ymd(t));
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
      <label class="chk">
        <input type="checkbox" data-k="${k}" ${d[k] ? "checked" : ""}>
        <span class="t"><b>${esc(t)}</b><span class="muted">${esc(sub)}</span></span>
        ${k === "rope" ? `<input class="num" type="number" inputmode="numeric" min="0" step="10" data-c="rope" value="${d.ropeCount ?? ""}" placeholder="${PLAN.ropeMinimum}" aria-label="Skips">` : ""}
      </label>`).join("");
    $("plan-title").textContent = p.exercises.length ? `${p.name}` : "";
    $("plan-note").textContent = p.exercises.length ? (p.gym ? "Tap an exercise to log it." : (p.note || "")) : (p.note || "");
    $("plan-list").innerHTML = p.exercises.map((e) => `
      <li><button data-ex="${esc(e.name)}" ${e.timed ? "disabled" : ""}><span>${esc(e.name)}</span><span class="sr">${e.sets} × ${esc(e.reps)}</span></button></li>`).join("");
  }

  function renderExOptions() {
    const todays = planFor(ymd(new Date())).exercises.filter((e) => !e.timed).map((e) => e.name);
    const all = allExercises().filter((e) => !todays.includes(e));
    const cur = $("ex").value;
    $("ex").innerHTML =
      (todays.length ? `<optgroup label="Today">${todays.map((e) => `<option>${esc(e)}</option>`).join("")}</optgroup>` : "") +
      `<optgroup label="All exercises">${all.map((e) => `<option>${esc(e)}</option>`).join("")}</optgroup>`;
    if (cur) $("ex").value = cur;
  }
  const lastLift = (ex) => S.lifts.filter((l) => l.ex === ex).sort((a, b) => b.ts - a.ts)[0];
  function renderLast() {
    const l = lastLift($("ex").value);
    $("last").textContent = l ? `Last time (${fmt(l.date)}): ` + l.sets.map((s) => `${s.kg} kg × ${s.r}`).join(", ") : "No previous sets for this exercise yet.";
  }
  function setRow(kg = "", r = "") {
    const i = $("sets").children.length + 1, el = document.createElement("div");
    el.className = "set";
    el.innerHTML = `<span class="muted">${i}</span><input type="number" inputmode="decimal" step="0.5" aria-label="Weight kg" value="${esc(kg)}"><input type="number" inputmode="numeric" aria-label="Reps" value="${esc(r)}"><button class="x" aria-label="Remove set">×</button>`;
    $("sets").appendChild(el);
  }
  function resetSets() {
    $("sets").innerHTML = "";
    const ex = $("ex").value, l = lastLift(ex);
    const planned = Object.values(PLAN.days).flatMap((p) => p.exercises).find((e) => e.name === ex);
    const n = l ? l.sets.length : (planned ? planned.sets : 3);
    for (let i = 0; i < n; i++) setRow(l && l.sets[i] ? l.sets[i].kg : "", l && l.sets[i] ? l.sets[i].r : "");
  }
  function renderLiftLog() {
    const rows = [...S.lifts].sort((a, b) => b.ts - a.ts).slice(0, 40);
    $("lift-log").innerHTML = rows.map((l) => `
      <li><span><b>${esc(l.ex)}</b><br><span class="muted">${l.sets.map((s) => esc(s.kg) + "×" + esc(s.r)).join(" · ")}</span></span>
      <span class="d">${esc(fmt(l.date))}<button class="del" data-lift="${esc(l.id)}" aria-label="Delete">×</button></span></li>`).join("") ||
      `<li class="muted">Your saved lifts will show here.</li>`;
  }

  const METRIC_LABEL = { kg: "kg", waist: "cm", fat: "%", muscle: "kg", visceral: "" };
  function renderBody() {
    const b = [...S.body].sort((a, c) => (a.date < c.date ? 1 : -1));
    $("body-log").innerHTML = b.slice(0, 30).map((x) => {
      const bits = [x.fat != null ? `fat ${esc(x.fat)}%` : "", x.muscle != null ? `muscle ${esc(x.muscle)} kg` : "", x.visceral != null ? `visceral ${esc(x.visceral)}` : "", x.waist != null ? `waist ${esc(x.waist)} cm` : ""].filter(Boolean).join(" · ");
      return `<li><span>${x.kg != null ? `<b>${esc(x.kg)} kg</b>` : ""}<br><span class="muted">${bits}</span></span>
        <span class="d">${esc(fmt(x.date))}<button class="del" data-body="${esc(x.date)}" aria-label="Delete">×</button></span></li>`;
    }).join("") || `<li class="muted">No entries yet. Log your first weigh-in above.</li>`;
    draw();
  }
  function draw() {
    const s = $("chart"), W = s.clientWidth, H = s.clientHeight;
    if (!W) return;
    const m = $("metric").value;
    const pts = S.body.filter((x) => x[m] != null).sort((a, c) => (a.date < c.date ? -1 : 1));
    if (pts.length < 2) {
      s.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity=".5" font-size="14">The trend appears after two entries</text>`;
      return;
    }
    const L = 44, R = 12, T = 14, B = 26, t0 = parse(pts[0].date), t1 = parse(pts.at(-1).date), span = Math.max(1, t1 - t0);
    let lo = Math.min(...pts.map((p) => p[m])), hi = Math.max(...pts.map((p) => p[m]));
    const pv = Math.max(0.5, (hi - lo) * 0.15); lo -= pv; hi += pv;
    const x = (d) => L + ((parse(d) - t0) / span) * (W - L - R), y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    const ticks = [lo + pv, (lo + hi) / 2, hi - pv];
    s.innerHTML =
      ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".12"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${v.toFixed(1)}</text>`).join("") +
      `<polyline fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" points="${pts.map((p) => x(p.date) + "," + y(p[m])).join(" ")}"/>` +
      pts.map((p) => `<circle cx="${x(p.date)}" cy="${y(p[m])}" r="4" fill="var(--acc)"/>`).join("") +
      (W > 360 ? `<text x="${L}" y="${H - 6}" font-size="12" fill="currentColor" opacity=".6">${esc(fmt(pts[0].date))}</text><text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${esc(fmt(pts.at(-1).date))}</text>` : "");
  }

  function renderAll() { renderHero(); renderToday(); renderLast(); renderLiftLog(); renderBody(); }

  // ---------- tabs ----------
  function showTab(t) {
    document.querySelectorAll(".tabs button").forEach((x) => x.setAttribute("aria-selected", x.dataset.t === t));
    document.querySelectorAll(".pane").forEach((p) => p.classList.toggle("on", p.id === "p-" + t));
    if (t === "body") draw();
  }
  document.querySelector(".tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showTab(b.dataset.t); });

  // ---------- today events ----------
  $("week").addEventListener("click", (e) => { const b = e.target.closest("[data-day]"); if (b) { sel = b.dataset.day; renderToday(); showTab("today"); } });
  $("day-pick").addEventListener("change", (e) => { if (e.target.value) { sel = e.target.value; renderToday(); } });
  $("checks").addEventListener("change", (e) => {
    const t = e.target, d = { ...(S.days[sel] || {}), date: sel };
    if (t.dataset.k) d[t.dataset.k] = t.checked;
    if (t.dataset.c) { const n = parseInt(t.value, 10); d.ropeCount = isNaN(n) ? null : n; if (n >= PLAN.ropeMinimum) d.rope = true; }
    S.days[sel] = d; save(); renderHero(); renderToday();
  });
  $("plan-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ex]"); if (!b) return;
    const name = b.dataset.ex;
    if (![...$("ex").options].some((o) => o.value === name)) $("ex").add(new Option(name, name));
    $("ex").value = name; renderLast(); resetSets(); showTab("lifts");
  });

  // ---------- lift events ----------
  $("ex").addEventListener("change", () => { renderLast(); resetSets(); });
  $("add-set").addEventListener("click", () => { const l = $("sets").lastElementChild; setRow(l ? l.children[1].value : "", l ? l.children[2].value : ""); });
  $("sets").addEventListener("click", (e) => {
    if (!e.target.classList.contains("x")) return;
    e.target.parentElement.remove();
    [...$("sets").children].forEach((r, i) => (r.firstElementChild.textContent = i + 1));
  });
  $("save-lift").addEventListener("click", () => {
    const sets = [...$("sets").children].map((r) => ({ kg: parseFloat(r.children[1].value), r: parseInt(r.children[2].value, 10) })).filter((s) => !isNaN(s.kg) && !isNaN(s.r));
    if (!sets.length) { $("last").textContent = "Add at least one set with weight and reps (0 kg for bodyweight)."; return; }
    S.lifts.push({ id: uid(), ex: $("ex").value, date: ymd(new Date()), ts: Date.now(), sets });
    save(); renderLast(); renderLiftLog();
    const b = $("save-lift"); b.textContent = "Saved ✓"; setTimeout(() => (b.textContent = "Save lift"), 1500);
  });
  $("lift-log").addEventListener("click", (e) => {
    const id = e.target.dataset.lift; if (!id) return;
    if (!confirm("Delete this lift?")) return;
    S.lifts = S.lifts.filter((l) => l.id !== id); save(); renderLast(); renderLiftLog();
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
  const BODY_IDS = { kg: "b-kg", waist: "b-waist", fat: "b-fat", muscle: "b-muscle", visceral: "b-visceral" };
  $("save-body").addEventListener("click", () => {
    const date = $("b-date").value, v = { date }; let any = false;
    for (const k in BODY_IDS) { const n = parseFloat($(BODY_IDS[k]).value); v[k] = isNaN(n) ? null : n; if (!isNaN(n)) any = true; }
    if (!date || !any) return;
    S.body = S.body.filter((x) => x.date !== date).concat(v); save(); renderBody();
    for (const k in BODY_IDS) $(BODY_IDS[k]).value = "";
  });
  $("body-log").addEventListener("click", (e) => {
    const d = e.target.dataset.body; if (!d) return;
    if (!confirm("Delete this entry?")) return;
    S.body = S.body.filter((x) => x.date !== d); save(); renderBody();
  });
  $("metric").addEventListener("change", draw);
  new ResizeObserver(draw).observe($("fig"));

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
      Object.assign(S.days, j.days || {});
      const ids = new Set(S.lifts.map((l) => l.id));
      (j.lifts || []).forEach((l) => { if (!l.id) l.id = uid(); if (!ids.has(l.id)) S.lifts.push(l); });
      (j.body || []).forEach((b) => { S.body = S.body.filter((x) => x.date !== b.date).concat(b); });
      save(); renderAll(); alertMsg("Backup imported and merged.");
    } catch (err) { alertMsg("That file isn't a valid backup."); }
    e.target.value = "";
  });
  $("wipe").addEventListener("click", () => {
    if (!confirm("Delete ALL training data on this phone? Export a backup first if you want to keep it.")) return;
    S = { days: {}, lifts: [], body: [] }; save(); renderAll(); alertMsg("All data deleted.");
  });

  // ---------- start ----------
  load();
  $("b-date").value = ymd(new Date());
  renderExOptions(); resetSets(); renderAll();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
