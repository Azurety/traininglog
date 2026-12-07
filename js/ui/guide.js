// Form guide dialog: setup, cues, mistakes, muscles and variations for an exercise.
import { esc } from "../core/util.js";
import { exerciseOrStub, variationsOf, getExercise, MUSCLES, EQUIPMENT } from "../core/library.js";
import { openDialog, on } from "./dom.js";

const LEVEL = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

function guideHtml(ex, { prescription = "", onSwap, swapLabel = "Use" } = {}) {
  const m = ex.muscles;
  const muscles = [
    ...m.primary.map((x) => `<span class="badge acc">${esc(MUSCLES[x])}</span>`),
    ...m.secondary.map((x) => `<span class="badge">${esc(MUSCLES[x])}</span>`)
  ].join("");
  const vars = variationsOf(ex.name, { samePattern: false, limit: 12 });
  const chain = (id, word) => { const e = getExercise(id); return e ? `<span class="muted">${word}: <button type="button" class="link" data-guide-to="${esc(e.name)}">${esc(e.name)}</button></span>` : ""; };
  return `
    ${prescription ? `<p class="note"><b>${esc(prescription)}</b></p>` : ""}
    <div class="tags">${muscles}${ex.level ? `<span class="badge ok">${esc(LEVEL[ex.level] || ex.level)}</span>` : ""}</div>
    <p>${esc(ex.setup)}</p>
    <h3>Key cues</h3>
    <ul class="guide-list">${ex.cues.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    <h3>Watch for</h3>
    <ul class="guide-list warn">${ex.mistakes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    ${ex.easier || ex.harder ? `<div class="row" style="margin-top:12px">${chain(ex.easier, "Easier")}${chain(ex.harder, "Harder")}</div>` : ""}
    ${vars.length ? `<h3>Variations</h3><ul class="pick-list">${vars.map((v) => `
      <li class="pick-item">
        <button type="button" data-guide-to="${esc(v.name)}"><b>${esc(v.name)}</b><span class="muted">${esc(v.pattern)} · ${esc(EQUIPMENT[v.equipment] || v.equipment)}</span></button>
        ${onSwap ? `<button type="button" class="btn small ghost" data-swap="${esc(v.name)}">${esc(swapLabel)}</button>` : ""}
      </li>`).join("")}</ul>` : ""}
    <p style="margin-top:16px"><a class="btn ghost wide" href="https://www.youtube.com/results?search_query=${encodeURIComponent(ex.video)}" target="_blank" rel="noopener">Find a demo video ↗</a></p>
    <p class="muted">General guidance, not personal coaching. Stop if something hurts.</p>`;
}

/**
 * Open the form guide for an exercise name.
 * Options: { prescription: "4 × 6–8 @ RIR 2", onSwap(name), swapLabel: "Swap" }.
 * With onSwap, each variation gets a button that calls it and closes the guide.
 */
export function openGuide(name, opts = {}) {
  let ex = exerciseOrStub(name);
  const d = openDialog({ title: ex.name, kicker: `${ex.pattern} · ${EQUIPMENT[ex.equipment] || ex.equipment}`, body: guideHtml(ex, opts) });
  const show = (n) => {
    ex = exerciseOrStub(n);
    d.dialog.querySelector(".dlg-top h2").textContent = ex.name;
    d.dialog.querySelector(".dlg-top .kicker").textContent = `${ex.pattern} · ${EQUIPMENT[ex.equipment] || ex.equipment}`;
    d.body.innerHTML = guideHtml(ex, { ...opts, prescription: n === name ? opts.prescription : "" });
    d.dialog.scrollTop = 0;
  };
  on(d.body, "click", "[data-guide-to]", (e, el) => show(el.dataset.guideTo));
  on(d.body, "click", "[data-swap]", (e, el) => { d.close(); opts.onSwap(el.dataset.swap); });
  return d;
}
