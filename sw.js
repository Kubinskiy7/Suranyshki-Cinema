// Service worker: кэширует сайт, чтобы он открывался без интернета. Сначала пробует сеть (чтобы видеть обновления), при ошибке берёт кэш.
const CACHE = "sc-v6";
const SHELL = ["./", "index.html", "css/style.css", "js/app.js", "js/data.js", "js/hall3d.js", "manifest.webmanifest",
  "lib/three.min.js", "lib/OrbitControls.js", "lib/BufferGeometryUtils.js", "lib/qrcode.js",
  "fonts/inter-cyrillic-wght-normal.woff2", "fonts/inter-latin-wght-normal.woff2",
  "fonts/playfair-display-cyrillic-700-normal.woff2", "fonts/playfair-display-latin-700-normal.woff2", "apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then(m => m || caches.match("index.html"))));
});
