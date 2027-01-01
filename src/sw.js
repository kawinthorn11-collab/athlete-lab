const prefix = "pete-athlete-lab-shell-";
const version = prefix + "__REVISION__";
const assets = __CORE__;
// The camera model is most of the download, so it waits for first use. It has its own cache, which an app update keeps.
const visionPrefix = "pete-athlete-lab-vision-";
const vision = visionPrefix + "__VISION__";
const base = self.registration.scope;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        assets.map(
          // "no-cache" asks the server if a file changed, so what the page just fetched is not sent twice.
          (path) => new Request(new URL(path, base), { cache: "no-cache" }),
        ),
      );
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if ((k.startsWith(prefix) && k !== version) || (k.startsWith(visionPrefix) && k !== vision)) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
// Only when the user asks: a new version never swaps in by itself during a workout.
self.addEventListener("message", (e) => {
  if (e.data === "update") self.skipWaiting();
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(base)) return;
  const path = e.request.url.slice(base.length).split("?")[0].replace(/^en$/, "en.html") || "index.html";
  if (path.startsWith("vision/")) {
    e.respondWith(
      (async () => {
        const cache = await caches.open(vision),
          url = new URL(path, base);
        const kept = await cache.match(url);
        if (kept) return kept;
        const fresh = await fetch(url, { cache: "no-cache" });
        // A full disk must not stop the camera from opening.
        if (fresh.ok) await cache.put(url, fresh.clone()).catch(() => {});
        return fresh;
      })(),
    );
    return;
  }
  if (!assets.includes(path)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version);
      return (await cache.match(new URL(path, base))) || fetch(e.request);
    })(),
  );
});
