// The dark card above the tabs: streak, this week's days and the training block.
import { esc, mondayOf, shift, parse, DN, plural } from "../core/util.js";
import { dayStatus, streak, cycleWeek } from "../core/program.js";
import { on } from "./dom.js";

const STATE_WORD = { done: " complete", part: " partly complete", none: "" };

// One day button of the Mon–Sun strip.
function dayButton(state, k, today) {
  const st = dayStatus(state, k), d = parse(k), isToday = k === today;
  return `<button type="button" class="wd ${st}${isToday ? " today" : ""}" data-day="${k}"${isToday ? ' aria-current="date"' : ""}>${DN[d.getDay()]} <b>${d.getDate()}</b><span class="vh">${STATE_WORD[st]}</span></button>`;
}

/** "half the sets, 90% loads, stop 4 reps short" from the cycle settings. */
export function deloadRule(cycle) {
  const style = cycle.style || "both", parts = [];
  const cutSets = style === "volume" || style === "both", cutLoad = style === "intensity" || style === "both";
  if (cutSets) parts.push(Number(cycle.setsPct) === 50 ? "half the sets" : `${cycle.setsPct}% of the sets`);
  if (cutLoad) parts.push(`${cycle.loadPct}% loads`);
  parts.push(`stop ${cycle.deloadRir} reps short`);
  return parts.join(", ");
}

// The training block line, or "" when the block is off or not started.
function blockLine(cycle, today) {
  const w = cycleWeek(cycle, today);
  if (!w.enabled || w.beforeStart || !w.week) return "";
  const n = w.weeksToDeload;
  if (w.deload) return `<button type="button" class="hero-block deload" data-go="plan"><span class="badge deload">Deload week</span> <span>${esc(deloadRule(cycle))}</span></button>`;
  const soon = n === 1 ? "deload next week" : `deload in ${plural(n, "week")}`;
  return `<button type="button" class="hero-block" data-go="plan">Week ${w.week} of ${w.length} · ${esc(w.label)} · RIR ${w.rir}${n != null ? ` · ${soon}` : ""}</button>`;
}

export default {
  mount(el, ctx) {
    this.el = el;
    on(el, "click", "[data-day]", (e, b) => ctx.go("today", { date: b.dataset.day }));
    on(el, "click", "[data-go]", (e, b) => ctx.go(b.dataset.go));
  },

  render(ctx) {
    const state = ctx.store.state, today = ctx.today(), mon = mondayOf(today);
    const days = Array.from({ length: 7 }, (_, i) => shift(mon, i));
    const done = days.filter((k) => dayStatus(state, k) === "done").length;
    const s = streak(state, today);
    const html = `
      <div class="hero-streak"><span class="big">${s}</span><span class="hero-streak-t">day streak</span></div>
      <div class="week" role="group" aria-label="This week">${days.map((k) => dayButton(state, k, today)).join("")}</div>
      <div class="hero-note">${done} of 7 days complete this week</div>
      ${blockLine(state.settings.cycle, today)}`;
    if (html !== this.last) { this.last = html; this.el.innerHTML = html; }
  }
};
