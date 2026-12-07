// Exercise picker dialog: search, filter by movement pattern, recent and suggested
// exercises, variations of the current one, and creating a custom exercise.
import { esc } from "../core/util.js";
import { allExercises, searchExercises, variationsOf, getExercise, setCustomExercises, PATTERNS, EQUIPMENT, MUSCLES, KINDS } from "../core/library.js";
import { DEFAULT_PROGRAM } from "../../data/plan.js";
import { ui, openDialog, on, toast } from "./dom.js";
import { openGuide } from "./guide.js";

const item = (e, current) => `
  <li class="pick-item${e.name === current ? " current" : ""}">
    <button type="button" data-pick="${esc(e.name)}"><b>${esc(e.name)}</b><span class="muted">${esc(e.pattern)} · ${esc(EQUIPMENT[e.equipment] || e.equipment)}${e.custom ? " · custom" : ""}</span></button>
    <button type="button" class="icon-btn" data-info="${esc(e.name)}" aria-label="Form guide for ${esc(e.name)}">?</button>
  </li>`;

function recentNames(limit = 8) {
  const lifts = [...(ui.store?.state.lifts || [])].sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
  const out = [];
  for (const l of lifts) { if (!out.includes(l.ex)) out.push(l.ex); if (out.length >= limit) break; }
  return out;
}

/**
 * Let the user choose an exercise. Resolves the exercise name, or null if cancelled.
 * Options: { title, current (name shown as current; its variations are listed first),
 *            suggest: [names] shown at the top, kinds: ["weight", …] to restrict, allowCreate = true }.
 */
export function pickExercise({ title = "Choose exercise", current = "", suggest = [], kinds = null, allowCreate = true } = {}) {
  return new Promise((resolve) => {
    let result = null, pattern = "", query = "";
    const okKind = (e) => !kinds || kinds.includes(e.kind);
    const usedPatterns = PATTERNS.filter((p) => allExercises().some((e) => e.pattern === p && okKind(e)));
    const d = openDialog({
      title,
      body: `
        <div class="pick-search">
          <input type="search" placeholder="Search exercises" aria-label="Search exercises" autocomplete="off">
          <div class="chips" role="group" aria-label="Movement pattern">
            <button type="button" class="chip" data-pat="" aria-pressed="true">All</button>
            ${usedPatterns.map((p) => `<button type="button" class="chip" data-pat="${esc(p)}" aria-pressed="false">${esc(p)}</button>`).join("")}
          </div>
        </div>
        <div class="pick-results"></div>`,
      onClose: () => resolve(result)
    });
    const input = d.body.querySelector("input"), box = d.body.querySelector(".pick-results");

    const section = (label, list) => (list.length ? `<h4>${esc(label)}</h4><ul class="pick-list">${list.map((e) => item(e, current)).join("")}</ul>` : "");
    const resolveNames = (names) => names.map((n) => getExercise(n) || (n ? { name: n, pattern: "Other", equipment: "other", kind: "weight" } : null)).filter((e) => e && okKind(e));

    function render() {
      let html = "";
      if (query || pattern) {
        const list = searchExercises(query, { pattern: pattern || undefined }).filter(okKind);
        html = list.length ? `<ul class="pick-list">${list.map((e) => item(e, current)).join("")}</ul>` : `<p class="empty">No exercise matches “${esc(query)}”.</p>`;
      } else {
        const seen = new Set();
        const take = (list) => list.filter((e) => !seen.has(e.name) && seen.add(e.name));
        const extras = ui.store?.state.program?.extras || DEFAULT_PROGRAM.extras || [];
        html += section("Suggested", take(resolveNames(suggest)));
        if (current && getExercise(current)) html += section(`Variations of ${getExercise(current).name}`, take(variationsOf(current, { limit: 10 }).filter(okKind)));
        html += section("Recent", take(resolveNames(recentNames())));
        html += section("Pinned", take(resolveNames(extras)));
        PATTERNS.forEach((p) => { html += section(p, take(allExercises().filter((e) => e.pattern === p && okKind(e)).sort((a, b) => a.name.localeCompare(b.name)))); });
      }
      if (allowCreate) html += `<p style="margin-top:14px"><button type="button" class="btn ghost wide" data-create>${query ? `Create “${esc(query)}”` : "Create a custom exercise"}</button></p>`;
      box.innerHTML = html;
    }

    input.addEventListener("input", () => { query = input.value.trim(); render(); });
    on(d.body, "click", "[data-pat]", (e, el) => {
      pattern = el.dataset.pat;
      d.body.querySelectorAll("[data-pat]").forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
      render();
    });
    on(d.body, "click", "[data-pick]", (e, el) => { result = el.dataset.pick; d.close(); });
    on(d.body, "click", "[data-info]", (e, el) => openGuide(el.dataset.info));
    on(d.body, "click", "[data-create]", async () => {
      const name = await createExercise(query);
      if (name) { result = name; d.close(); }
    });
    render();
    setTimeout(() => input.focus({ preventScroll: true }), 50);
  });
}

/** Form to create a custom exercise. Resolves the new name, or null. */
export function createExercise(initialName = "") {
  return new Promise((resolve) => {
    let result = null;
    const opts = (list, labels) => list.map((v) => `<option value="${esc(v)}">${esc(labels ? labels[v] : v)}</option>`).join("");
    const d = openDialog({
      title: "New exercise",
      body: `
        <form>
          <div class="field"><label for="cx-name">Name</label><input id="cx-name" required value="${esc(initialName)}" autocomplete="off"></div>
          <div class="grid">
            <div class="field"><label for="cx-pat">Movement</label><select id="cx-pat">${opts(PATTERNS)}</select></div>
            <div class="field"><label for="cx-eq">Equipment</label><select id="cx-eq">${opts(Object.keys(EQUIPMENT), EQUIPMENT)}</select></div>
          </div>
          <div class="field"><label for="cx-kind">Logged as</label><select id="cx-kind">
            <option value="weight">Weight × reps</option><option value="bodyweight">Bodyweight reps</option><option value="band">Band reps</option>
            <option value="time">Time per set</option><option value="cardio">Cardio minutes</option></select></div>
          <div class="field"><span class="label">Main muscles</span><div class="tags">${Object.entries(MUSCLES).map(([k, v]) => `<label class="toggle chip"><input type="checkbox" value="${k}"> ${esc(v)}</label>`).join("")}</div></div>
          <div class="field"><label for="cx-setup">Setup and cues (optional, one per line)</label><textarea id="cx-setup" rows="3"></textarea></div>
          <div class="dlg-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Create</button></div>
        </form>`,
      onClose: () => resolve(result)
    });
    const f = d.body.querySelector("form");
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = f.querySelector("#cx-name").value.trim();
      if (!name) return;
      const existing = getExercise(name);
      if (existing && !existing.custom) { toast(`“${existing.name}” is already in the library.`); result = existing.name; d.close(); return; }
      const lines = f.querySelector("#cx-setup").value.split("\n").map((s) => s.trim()).filter(Boolean);
      const ex = {
        name,
        pattern: f.querySelector("#cx-pat").value,
        equipment: f.querySelector("#cx-eq").value,
        kind: KINDS.includes(f.querySelector("#cx-kind").value) ? f.querySelector("#cx-kind").value : "weight",
        muscles: { primary: [...f.querySelectorAll("input[type=checkbox]:checked")].map((c) => c.value), secondary: [] },
        level: "beginner",
        variations: [],
        ...(lines.length ? { setup: lines[0], cues: lines.slice(1) } : {})
      };
      ui.store.update((s) => { s.custom = s.custom.filter((c) => c.name.toLowerCase() !== name.toLowerCase()).concat(ex); }, { custom: true });
      setCustomExercises(ui.store.state.custom);
      toast(`Created “${name}”.`);
      result = name;
      d.close();
    });
  });
}
