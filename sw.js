// Offline support: keeps a copy of the app on the phone. Bump VERSION after each update.
// Your data is NOT here — it lives in IndexedDB and is never touched by this file.
const VERSION = "v42";
const FILES = ["./", "index.html", "app.css", "app.js", "db.js", "fx.js", "import-moneylover.js", "sounds.js", "xlsx.js", "import-mywallet.js", "import-gl.js", "xls.js", "import-r4.js", "bench.js", "import-endowus.js", "prices.json", "ipc-es.json", "ipv-and.json", "categories.js", "icons.js", "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))); self.clients.claim(); });
// Network first (so updates arrive), cache as fallback when offline.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // "no-cache": always ask the server (cheap ETag check) instead of the browser's 10-minute HTTP cache.
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
