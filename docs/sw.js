const prefix = "pete-athlete-lab-shell-";
const version = prefix + "8015d5cb9098b1";
const assets = ["anton.woff2","app-th.html","app.en.js","app.html","app.js","app.th.webmanifest","app.webmanifest","coach.json","drive.webp","gallery.json","icon-180.png","icon-192.png","icon-512.png","latin.woff2","licenses.txt","moves/air-0.webp","moves/air-1.webp","moves/air.mp4","moves/ankle-0.webp","moves/ankle-1.webp","moves/arnold-0.webp","moves/arnold-1.webp","moves/assisted-0.webp","moves/assisted-1.webp","moves/assisted.mp4","moves/barDead-0.webp","moves/barDead-1.webp","moves/barDead.mp4","moves/barRdl-0.webp","moves/barRdl-1.webp","moves/barRdl.mp4","moves/barRow-0.webp","moves/barRow-1.webp","moves/barRow.mp4","moves/barcurl-0.webp","moves/barcurl-1.webp","moves/barcurl.mp4","moves/benchPress-0.webp","moves/benchPress-1.webp","moves/benchPress.mp4","moves/bicycle-0.webp","moves/bicycle-1.webp","moves/bird-0.webp","moves/bird-1.webp","moves/bird.mp4","moves/bridge-0.webp","moves/bridge-1.webp","moves/bridge.mp4","moves/bulgarian-0.webp","moves/bulgarian-1.webp","moves/bulgarian.mp4","moves/cat-0.webp","moves/cat-1.webp","moves/cat.mp4","moves/chestRow-0.webp","moves/chestRow-1.webp","moves/chestRow.mp4","moves/chinup-0.webp","moves/chinup-1.webp","moves/clam-0.webp","moves/clam-1.webp","moves/climber-0.webp","moves/climber-1.webp","moves/climber.mp4","moves/closePush-0.webp","moves/closePush-1.webp","moves/conc-0.webp","moves/conc-1.webp","moves/conc.mp4","moves/crunch-0.webp","moves/crunch-1.webp","moves/crunch.mp4","moves/curl-0.webp","moves/curl-1.webp","moves/curl.mp4","moves/curlUp-0.webp","moves/curlUp-1.webp","moves/curlUp.mp4","moves/dbCalf-0.webp","moves/dbCalf-1.webp","moves/dbLunge-0.webp","moves/dbLunge-1.webp","moves/dbLunge.mp4","moves/dbRow-0.webp","moves/dbRow-1.webp","moves/dbRow.mp4","moves/deadbug-0.webp","moves/deadbug-1.webp","moves/deadbug.mp4","moves/donkey-0.webp","moves/donkey-1.webp","moves/donkey.mp4","moves/floor-0.webp","moves/floor-1.webp","moves/floor.mp4","moves/floorFly-0.webp","moves/floorFly-1.webp","moves/floorFly.mp4","moves/freehinge-0.webp","moves/freehinge-1.webp","moves/freehinge.mp4","moves/frontRaise-0.webp","moves/frontRaise-1.webp","moves/frontRaise.mp4","moves/frontSquat-0.webp","moves/frontSquat-1.webp","moves/frontSquat.mp4","moves/heelTap-0.webp","moves/heelTap-1.webp","moves/heelTap.mp4","moves/hinge-0.webp","moves/hinge-1.webp","moves/hinge.mp4","moves/hipRock-0.webp","moves/hipRock-1.webp","moves/hipThrust-0.webp","moves/hipThrust-1.webp","moves/hipThrust.mp4","moves/hydrant-0.webp","moves/hydrant-1.webp","moves/hydrant.mp4","moves/incline-0.webp","moves/incline-1.webp","moves/incline.mp4","moves/inclinePush-0.webp","moves/inclinePush-1.webp","moves/inclinePush.mp4","moves/jack-0.webp","moves/jack-1.webp","moves/jack.mp4","moves/kickback-0.webp","moves/kickback-1.webp","moves/kickback.mp4","moves/kneePush-0.webp","moves/kneePush-1.webp","moves/kneePush.mp4","moves/lateral-0.webp","moves/lateral-1.webp","moves/lateral.mp4","moves/legRaise-0.webp","moves/legRaise-1.webp","moves/legRaise.mp4","moves/lunge-0.webp","moves/lunge-1.webp","moves/lunge.mp4","moves/march-0.webp","moves/march-1.webp","moves/march.mp4","moves/needle-0.webp","moves/needle-1.webp","moves/pike-0.webp","moves/pike-1.webp","moves/pike.mp4","moves/press-0.webp","moves/press-1.webp","moves/press.mp4","moves/pullover-0.webp","moves/pullover-1.webp","moves/pullover.mp4","moves/pullup-0.webp","moves/pullup-1.webp","moves/pullup.mp4","moves/pushup-0.webp","moves/pushup-1.webp","moves/pushup.mp4","moves/raise-0.webp","moves/raise-1.webp","moves/raise.mp4","moves/rear-0.webp","moves/rear-1.webp","moves/revCrunch-0.webp","moves/revCrunch-1.webp","moves/reverse-0.webp","moves/reverse-1.webp","moves/row-0.webp","moves/row-1.webp","moves/row.mp4","moves/scapPull-0.webp","moves/scapPull-1.webp","moves/seated-0.webp","moves/seated-1.webp","moves/seated.mp4","moves/shoulderTap-0.webp","moves/shoulderTap-1.webp","moves/shoulderTap.mp4","moves/shrug-0.webp","moves/shrug-1.webp","moves/sideBend-0.webp","moves/sideBend-1.webp","moves/sideBend.mp4","moves/sideLeg-0.webp","moves/sideLeg-1.webp","moves/sideLeg.mp4","moves/sideRaise-0.webp","moves/sideRaise-1.webp","moves/singleBridge-0.webp","moves/singleBridge-1.webp","moves/skater-0.webp","moves/skater-1.webp","moves/skater.mp4","moves/skull-0.webp","moves/skull-1.webp","moves/skull.mp4","moves/slRdl-0.webp","moves/slRdl-1.webp","moves/slRdl.mp4","moves/split-0.webp","moves/split-1.webp","moves/split.mp4","moves/squat-0.webp","moves/squat-1.webp","moves/squat.mp4","moves/squeeze-0.webp","moves/squeeze-1.webp","moves/squeeze.mp4","moves/step-0.webp","moves/step-1.webp","moves/stepUp-0.webp","moves/stepUp-1.webp","moves/stepUp.mp4","moves/sumo-0.webp","moves/sumo-1.webp","moves/sumo.mp4","moves/sumoDb-0.webp","moves/sumoDb-1.webp","moves/sumoDb.mp4","moves/superman-0.webp","moves/superman-1.webp","moves/superman.mp4","moves/thigh-0.webp","moves/thigh-1.webp","moves/thigh.mp4","moves/triExt-0.webp","moves/triExt-1.webp","moves/triExt.mp4","moves/twist-0.webp","moves/twist-1.webp","moves/twist.mp4","moves/w-0.webp","moves/w-1.webp","moves/wall-0.webp","moves/wall-1.webp","moves/wall.mp4","moves/wrist-0.webp","moves/wrist-1.webp","moves/zottman-0.webp","moves/zottman-1.webp","style.css","thai.woff2","welcome.webp"];
// The camera model is most of the download, so it waits for first use. It has its own cache, which an app update keeps.
const visionPrefix = "pete-athlete-lab-vision-";
const vision = visionPrefix + "f63515fc3bb48e";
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
