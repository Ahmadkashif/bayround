// Lets the walk page open in a greenhouse with no signal. Nothing else is kept.
const KEEP = "walk-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== KEEP).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(KEEP).then((c) => c.put(e.request, copy)); } return r; })));
  } else if (e.request.mode === "navigate" && url.pathname === "/app/walk") {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok && !r.redirected) { const copy = r.clone(); caches.open(KEEP).then((c) => c.put("/app/walk", copy)); } return r; }).catch(() => caches.match("/app/walk").then((hit) => hit ?? Response.error())));
  }
});
