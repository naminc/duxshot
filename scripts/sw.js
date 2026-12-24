/* global REVISION, CORE */
const prefix = "duxshot-site-";
const cacheName = prefix + REVISION;
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(CORE)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(prefix) && key !== cacheName).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (event) => {
  if (event.data === "activate") void self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (!request.mode.includes("navigate") && !/^\/(?:_next\/static\/|media\/|icons\/|licenses\/)/.test(url.pathname) && !url.pathname.endsWith(".txt")) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (request.mode !== "navigate") {
      const cached = await cache.match(request);
      if (cached) return cached;
    }
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return await cache.match(request) ??
        (request.mode === "navigate" ? await cache.match(url.pathname) ?? await cache.match("/offline.html") : undefined) ??
        Response.error();
    }
  })());
});
