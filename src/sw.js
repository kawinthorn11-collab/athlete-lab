const prefix = "pete-athlete-lab-shell-";
const version = prefix + "__REVISION__";
const assets = __CORE__;
// The camera model is most of the download, so it waits for first use. It has its own cache, which an app update keeps.
const visionPrefix = "pete-athlete-lab-vision-";
const vision = visionPrefix + "__VISION__";
const base = new URL("./", self.location).href;
// The app answers at /app. Installs from before that also hold this file for the whole site. There it stores nothing
// and only sends the old addresses on, so an old home-screen icon still opens without a connection.
const old = self.registration.scope === base;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      if (old) return;
      const cache = await caches.open(version);
      await Promise.all(
        assets.map(async (path) => {
          const url = new URL(path, base);
          // "no-cache" asks the server if a file changed, so what the page just fetched is not sent twice.
          const r = await fetch(url, { cache: "no-cache" });
          if (!r.ok) throw Error(path);
          // A host may answer app.html with a redirect to /app. A page load refuses a stored redirect, so keep a plain copy.
          await cache.put(url, r.redirected ? new Response(await r.blob(), { headers: r.headers }) : r);
        }),
      );
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      if (!old) for (const k of await caches.keys())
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
  let path = e.request.url.slice(base.length).split(/[?#]/)[0];
  if (old) {
    const page = path.match(/^(?:|index|en|th)(?:\.html)?$/);
    // "no-cache": right after the move, the browser may still hold the page that used to be here.
    if (page && e.request.mode === "navigate") e.respondWith(fetch(e.request, { cache: "no-cache" }).catch(() => Response.redirect(new URL(path.startsWith("th") ? "app-th" : "app", base))));
    // The first visit to /app still goes through here. Without this the new page could run a script kept from the old one.
    else if (assets.includes(path)) e.respondWith(fetch(e.request, { cache: "no-cache" }));
    return;
  }
  if (/^app(-th)?$/.test(path)) path += ".html";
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
