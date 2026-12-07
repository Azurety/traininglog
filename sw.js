// Offline support. Bump VERSION whenever you change any file so phones pick up the update.
const VERSION = "v3.0.0";
const FILES = [
  "./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "css/base.css", "css/today.css", "css/session.css", "css/lifts.css", "css/body.css", "css/review.css", "css/plan.css", "css/settings.css",
  "data/plan.js", "data/templates.js", "data/exercises/lower.js", "data/exercises/push.js", "data/exercises/pull.js", "data/exercises/other.js",
  "js/app.js",
  "js/core/util.js", "js/core/store.js", "js/core/library.js", "js/core/program.js", "js/core/progression.js", "js/core/stats.js",
  "js/ui/dom.js", "js/ui/guide.js", "js/ui/picker.js", "js/ui/timer.js", "js/ui/chart.js", "js/ui/hero.js",
  "js/ui/today.js", "js/ui/session.js", "js/ui/lifts.js", "js/ui/body.js", "js/ui/review.js", "js/ui/plan.js", "js/ui/settings.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first, so updates show when online; cache when offline. Only good
// same-origin responses are cached.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});
