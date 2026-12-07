// Shared DOM helpers for every view: selectors, delegated events, toasts and dialogs.
import { esc } from "../core/util.js";

/** Shared app context, filled in by app.js: { store, go, today }. */
export const ui = { store: null, go: null, today: null };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Build one element from an HTML string. */
export function h(html) {
  const t = document.createElement("template");
  t.innerHTML = String(html).trim();
  return t.content.firstElementChild;
}

/** Delegated listener: on(root, "click", "[data-act]", (e, el) => …). Returns an unbind function. */
export function on(root, type, selector, fn) {
  const handler = (e) => {
    const el = e.target.closest(selector);
    if (el && root.contains(el)) fn(e, el);
  };
  root.addEventListener(type, handler);
  return () => root.removeEventListener(type, handler);
}

const floating = () => ["toasts", "rest"].map((id) => document.getElementById(id)).filter(Boolean);

/** Where floating UI must live: the top-most open modal dialog, or the body. */
export function topLayer() {
  const open = $$("dialog[open]");
  return open.length ? open[open.length - 1] : document.body;
}

/**
 * Show a short message. Options: { action: "Undo", onAction: fn, ms: 3500 }.
 * Returns a function that dismisses it.
 */
export function toast(msg, { action, onAction, ms = 3500 } = {}) {
  const box = $("#toasts");
  if (!box) return () => {};
  const layer = topLayer();
  if (box.parentElement !== layer) layer.appendChild(box);
  box.classList.toggle("lift", !$("#rest")?.hidden);
  const el = h(`<div class="toast" role="status"><span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ""}</div>`);
  let done = false;
  const close = () => { if (done) return; done = true; el.remove(); };
  if (action) el.querySelector("button").addEventListener("click", () => { close(); onAction && onAction(); });
  box.appendChild(el);
  setTimeout(close, action ? Math.max(ms, 6000) : ms);
  return close;
}

/**
 * Open a modal dialog. `body` is an HTML string or a Node.
 * Options: { title, kicker, sub, className ("full" for full screen), onClose, closeLabel }.
 * Returns { dialog, body, close }. The dialog is removed from the page when closed.
 */
export function openDialog({ title = "", kicker = "", sub = "", body = "", className = "", onClose, closeLabel = "Close" } = {}) {
  const dlg = document.createElement("dialog");
  if (className) dlg.className = className;
  dlg.setAttribute("aria-label", title || "Dialog");
  dlg.innerHTML = `
    <div class="dlg-top">
      <div>${kicker ? `<span class="kicker">${esc(kicker)}</span>` : ""}${title ? `<h2>${esc(title)}</h2>` : ""}${sub ? `<p class="muted">${esc(sub)}</p>` : ""}</div>
      <button type="button" class="x" data-close aria-label="${esc(closeLabel)}">×</button>
    </div>
    <div class="dlg-body"></div>`;
  const content = dlg.querySelector(".dlg-body");
  if (typeof body === "string") content.innerHTML = body; else if (body) content.appendChild(body);
  document.body.appendChild(dlg);
  let closed = false;
  const close = (value) => {
    if (closed) return;
    closed = true;
    if (dlg.open) dlg.close();
    // Move floating UI out of the dialog (to the next open dialog or the body) before it goes.
    const layer = topLayer();
    floating().forEach((el) => { if (dlg.contains(el)) layer.appendChild(el); });
    dlg.remove();
    onClose && onClose(value);
  };
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg && !className.includes("full")) close();
    if (e.target.closest("[data-close]")) close();
  });
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  // Keep the toasts and the rest timer visible above the modal.
  floating().forEach((el) => dlg.appendChild(el));
  return { dialog: dlg, body: content, close };
}

/** Ask a yes/no question in a dialog. Resolves true when confirmed. */
export function confirmAsk(message, { title = "Are you sure?", ok = "Delete", cancel = "Cancel", danger = true } = {}) {
  return new Promise((resolve) => {
    let answer = false;
    const d = openDialog({
      title,
      body: `<p>${esc(message)}</p><div class="dlg-actions"><button type="button" class="btn ghost" data-close>${esc(cancel)}</button><button type="button" class="btn${danger ? "" : ""}" data-ok>${esc(ok)}</button></div>`,
      onClose: () => resolve(answer)
    });
    d.body.querySelector("[data-ok]").addEventListener("click", () => { answer = true; d.close(); });
    d.body.querySelector("[data-ok]").focus();
  });
}

/** Ask for a line of text. Resolves the trimmed text, or null if cancelled. */
export function promptAsk(label, { title = "", value = "", ok = "Save", placeholder = "" } = {}) {
  return new Promise((resolve) => {
    let answer = null;
    const d = openDialog({
      title,
      body: `<form><div class="field"><label for="prompt-in">${esc(label)}</label><input id="prompt-in" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off"></div><div class="dlg-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">${esc(ok)}</button></div></form>`,
      onClose: () => resolve(answer)
    });
    const input = d.body.querySelector("input");
    d.body.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); answer = input.value.trim() || null; d.close(); });
    input.focus(); input.select();
  });
}

/** Save text as a file download. */
export function download(filename, text, type = "application/json") {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const vibrate = (pattern) => { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ } };

/** Pressed state for a group of toggle buttons (segmented controls, chips). */
export function setPressed(buttons, isOn) { buttons.forEach((b) => b.setAttribute("aria-pressed", String(!!isOn(b)))); }
