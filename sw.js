/* Toutes les ouvertures : service worker (fabriqué par construire-site.js, ne pas modifier à la main) */
const VERSION = "ac2e62301143", CACHE = "ouvertures-" + VERSION, POLICES = "ouvertures-polices";
const FICHIERS = ["./","index.html","moteur.js","explications.js","ia.js","catalogue.json","familles.json","installer.js","icones/icone-192.png","icones/icone-512.png","icones/icone-maskable-512.png","icones/apple-touch-icon.png","icones/favicon-32.png","manifest.webmanifest"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("ouvertures-") && k !== CACHE && k !== POLICES).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === self.location.origin) {
    if (r.mode === "navigate") { e.respondWith(caches.match("index.html").then((x) => x || fetch(r))); return; }
    e.respondWith(caches.match(r, { ignoreSearch: true }).then((x) => x || fetch(r)));
    return;
  }
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(POLICES).then(async (c) => {
      const x = await c.match(r);
      if (x) return x;
      const y = await fetch(r);
      if (y.ok || y.type === "opaque") c.put(r, y.clone());
      return y;
    }));
  }
});
