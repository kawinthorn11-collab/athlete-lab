const prefix = "pete-athlete-lab-shell-";
const version = prefix + "7eed4b53b1fefe";
const assets = ["anton.woff2","app.js","app.webmanifest","cloud.js","coach.json","drive.png","gallery.json","icon-180.png","icon-192.png","icon-512.png","index.html","latin.woff2","licenses.txt","style.css","thai.woff2","vision/embed.tflite","vision/pose.task","vision/vision.js","vision/vision_wasm_internal.js","vision/vision_wasm_internal.wasm","vision/vision_wasm_nosimd_internal.js","vision/vision_wasm_nosimd_internal.wasm"];
const base = self.registration.scope;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        assets.map(
          (path) => new Request(new URL(path, base), { cache: "reload" }),
        ),
      );
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== version) await caches.delete(k);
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
  const path = e.request.url.slice(base.length).split("?")[0] || "index.html";
  if (!assets.includes(path)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version);
      return (await cache.match(new URL(path, base))) || fetch(e.request);
    })(),
  );
});
