/* غرفة الموديلات — service worker
   Caches the shell so the app opens instantly, and gives a sane page when offline.
   API calls and fonts are never cached: they always go to the network. */

const BUILD = "2026-12-27T22:38";
const V = "room-" + BUILD;
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/icon-1024.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all(SHELL.map((u) =>
      c.add(new Request(u, { cache: "reload" })).catch(() => {})
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // worker API + Google fonts: straight to network
  if (url.pathname.indexOf("/api/") !== -1) return;

  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = (await c.match("./index.html")) || (await c.match("./"));
      const net = fetch(req).then((r) => {
        if (r && r.ok) c.put("./index.html", r.clone()).catch(() => {});
        return r;
      }).catch(() => null);
      if (hit) { net; return hit; }                    // instant open, refresh in the background
      return (await net) || new Response("", { status: 503, statusText: "offline" });
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(V);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) {
      fetch(req).then((r) => { if (r && r.ok) c.put(req, r.clone()).catch(() => {}); }).catch(() => {});
      return hit;
    }
    try { return await fetch(req); }
    catch (err) { return new Response("", { status: 504, statusText: "offline" }); }
  })());
});
