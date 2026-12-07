// Global rest timer: a floating bar that stays visible across tabs and inside
// workout mode. Uses an end timestamp, so it stays correct after the screen locks.
import { esc, pad } from "../core/util.js";
import { ui, topLayer, vibrate } from "./dom.js";

let end = 0, total = 0, label = "", tick = null, goTimer = null, audio = null;
const listeners = new Set();
const el = () => document.getElementById("rest");

const fmtLeft = (s) => `${Math.floor(s / 60)}:${pad(s % 60)}`;
const settings = () => ui.store?.state.settings.rest || { sound: true, vibrate: true, default: 90 };

function beep() {
  if (!settings().sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    [0, 0.22, 0.44].forEach((t, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = i === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, audio.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18);
      o.connect(g).connect(audio.destination);
      o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2);
    });
  } catch (e) { /* no audio */ }
}

function render() {
  const box = el();
  if (!box) return;
  const layer = topLayer();
  if (box.parentElement !== layer) layer.appendChild(box);
  const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
  const pct = total ? Math.max(0, Math.min(100, (left / total) * 100)) : 0;
  box.querySelector(".rest-n").textContent = left ? fmtLeft(left) : "Go!";
  box.querySelector(".rest-bar > i").style.width = `${pct}%`;
  box.classList.toggle("go", !left);
  if (!left && tick) {
    clearInterval(tick); tick = null;
    beep();
    if (settings().vibrate) vibrate([200, 100, 200, 100, 300]);
    listeners.forEach((f) => f({ done: true }));
    clearTimeout(goTimer);
    goTimer = setTimeout(stopRest, 6000);
  }
}

/** Start (or restart) the rest timer for `sec` seconds, with an optional label like "Back squat · set 2". */
export function startRest(sec = settings().default, text = "") {
  const box = el();
  if (!box || !(sec > 0)) return;
  clearInterval(tick); clearTimeout(goTimer);
  total = Math.round(sec); end = Date.now() + total * 1000; label = text;
  box.innerHTML = `
    <div class="rest-t"><span>${esc(label || "Rest")}</span><b class="rest-n">${fmtLeft(total)}</b></div>
    <button type="button" data-rest="-15" aria-label="15 seconds less">−15</button>
    <button type="button" data-rest="15" aria-label="15 seconds more">+15</button>
    <button type="button" data-rest="stop" aria-label="Stop timer">✕</button>
    <div class="rest-bar"><i></i></div>`;
  box.hidden = false;
  // Unlock audio on this user gesture so the end beep can play later.
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); } catch (e) { /* ignore */ }
  tick = setInterval(render, 250);
  render();
  listeners.forEach((f) => f({ started: true, sec: total }));
}

/** Stop and hide the timer. */
export function stopRest() {
  clearInterval(tick); clearTimeout(goTimer); tick = null; end = 0;
  const box = el();
  if (box) { box.hidden = true; box.innerHTML = ""; }
  listeners.forEach((f) => f({ stopped: true }));
}

/** Add or remove seconds while running. */
export function adjustRest(delta) {
  if (!tick) return;
  end = Math.max(Date.now() + 1000, end + delta * 1000);
  total = Math.max(total, Math.ceil((end - Date.now()) / 1000));
  render();
}

export const restRunning = () => !!tick;
export const restLeft = () => (tick ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : 0);
/** Listen for { started, done, stopped } events. Returns an unsubscribe function. */
export const onRest = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-rest]");
  if (!b || !el()?.contains(b)) return;
  const v = b.dataset.rest;
  if (v === "stop") stopRest(); else adjustRest(Number(v));
});
document.addEventListener("visibilitychange", () => { if (!document.hidden && tick) render(); });
