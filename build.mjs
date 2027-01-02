import { script } from "./src/cues.js";
import { exercises } from "./src/training.js";
import { drawn } from "./src/figures.js";
import { build } from "esbuild";
import { translate, translateHtml } from "./scripts/translate.mjs";
import {
  existsSync,
  readdirSync,
  readFileSync as read,
  writeFileSync as write,
  copyFileSync as cp,
  mkdirSync,
  rmSync,
} from "node:fs";
import { createHash } from "node:crypto";
// Public addresses for accounts and payments. See .env.example; without them those parts stay switched off.
// OUT builds somewhere else, which the account test uses. Such a build may talk to a database on this computer.
const trial = process.env.OUT;
if (!trial && existsSync(".env")) process.loadEnvFile(".env");
const env = (name) => (process.env[name] || "").trim();
for (const name of ["SUPABASE_URL", "LEMONSQUEEZY_CHECKOUT_MONTHLY", "LEMONSQUEEZY_CHECKOUT_YEARLY", "LEMONSQUEEZY_CHECKOUT_LIFETIME", "LEMONSQUEEZY_PORTAL_URL"])
  if (env(name) && new URL(env(name)).protocol !== "https:" && !(trial && new URL(env(name)).hostname === "127.0.0.1")) throw Error(name + " must start with https://");
// The anon key is meant for browsers. A service key would open every account, so it must never be built in.
if (/^sb_secret_/.test(env("SUPABASE_ANON_KEY")) || /service_role/.test(Buffer.from(env("SUPABASE_ANON_KEY").split(".")[1] || "", "base64").toString()))
  throw Error("SUPABASE_ANON_KEY holds a secret key");
const checkout = { monthly: env("LEMONSQUEEZY_CHECKOUT_MONTHLY"), yearly: env("LEMONSQUEEZY_CHECKOUT_YEARLY"), lifetime: env("LEMONSQUEEZY_CHECKOUT_LIFETIME") };
const define = {
  __SUPABASE_URL__: JSON.stringify(env("SUPABASE_URL").replace(/\/+$/, "")),
  __SUPABASE_KEY__: JSON.stringify(env("SUPABASE_ANON_KEY")),
  __CHECKOUT__: JSON.stringify(checkout),
  __PORTAL__: JSON.stringify(env("LEMONSQUEEZY_PORTAL_URL")),
};
const selling = !!(env("SUPABASE_URL") && env("SUPABASE_ANON_KEY") && checkout.monthly && checkout.yearly && checkout.lifetime);
if (trial && !/^\.local\/[\w-]+\/$/.test(trial)) throw Error("OUT must be a folder inside .local, ending with /");
const out = trial || "docs/";
// GitHub Pages keeps the custom domain in docs/CNAME. A build must not drop it.
const domain = existsSync(out + "CNAME") && read(out + "CNAME");
rmSync(out, { recursive: true, force: true });
mkdirSync(out + "vision", { recursive: true });
write(out + ".nojekyll", "");
if (domain) write(out + "CNAME", domain);
const icons =
  "activity arrow-right arrow-up-right biceps-flexed book-open calendar-days calendar-range chart-no-axes-combined check chevron-down chevron-left chevron-right circle-check circle-help clock-3 dumbbell footprints heart-pulse history house layers-3 list-checks lock-keyhole minus move-right pause play plus scan-line settings-2 shield-check skip-forward sliders-horizontal timer user-round utensils volume-2 volume-x x camera trash-2 download upload refresh-cw menu notebook-text flame target info arrow-left wheat egg-fried milk sandwich drumstick salad soup fish beef bean banana cup-soda bike mail".split(
    " ",
  );
const sprite = icons
  .map((name) => {
    const source = read(
      "node_modules/lucide-static/icons/" + name + ".svg",
      "utf8",
    );
    return (
      '<symbol id="i-' +
      name +
      '" viewBox="0 0 24 24">' +
      source.split(">\n").slice(2).join(">\n").split("</svg>")[0] +
      "</symbol>"
    );
  })
  .join("");
// Browsers may only reach our own files and, once accounts are on, our own database.
const origin = env("SUPABASE_URL") && new URL(env("SUPABASE_URL")).origin;
const page = read("src/index.html", "utf8").replace("__ICONS__", sprite).replace("connect-src 'self'", "connect-src 'self'" + (origin ? " " + origin : ""));
write(out + "app-th.html", page);
const english = JSON.parse(read("src/lang/en.json", "utf8")),
  missing = new Set();
const manifest = JSON.parse(read("src/app.webmanifest", "utf8"));
manifest.description = translateHtml(manifest.description, english, missing);
write(out + "app.webmanifest", JSON.stringify({ ...manifest, lang: "en", start_url: "/app" }));
cp("src/app.webmanifest", out + "app.th.webmanifest");
// Saved links to the addresses the app had before it moved to /app.
for (const [from, to] of [["en", "app"], ["th", "app-th"]])
  write(out + from + ".html", `<!doctype html><html lang="${from}"><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=./${to}.html"><link rel="canonical" href="https://athletelab.dev/${to}"><title>Athlete Lab</title><a href="./${to}.html">Athlete Lab</a></html>\n`);
write(
  out + "app.html",
  translateHtml(page, english, missing)
    .replace('<html lang="th">', '<html lang="en">')
    .replace("./app.js", "./app.en.js")
    .replace("./app.th.webmanifest", "./app.webmanifest")
    .replace("share-th.jpg", "og-image.png")
    .replace('property="og:url" content="https://athletelab.dev/app-th"', 'property="og:url" content="https://athletelab.dev/app"')
    .replace('rel="canonical" href="https://athletelab.dev/app-th"', 'rel="canonical" href="https://athletelab.dev/app"')
    .replace("share-th.jpg", "og-image.png")
    .replace('content="th_TH"', 'content="en_US"'),
);
// Read by Cloudflare Pages only. GitHub Pages ignores them.
write(out + "_headers", read("src/_headers", "utf8").replaceAll(" __DATABASE__", origin ? " " + origin : ""));
for (const file of ["_redirects", "style.css", "landing.css", "404.html", "robots.txt", "sitemap.xml"]) cp("src/" + file, out + file);
// Hosts answer app.html at /app.
write(out + "index.html", read("src/landing.html", "utf8").replaceAll("__APP__", "./app").replace("__ICONS__", sprite.match(/<symbol id="i-(?:scan-line|dumbbell|volume-2|utensils)".*?<\/symbol>/gs).join("")));
mkdirSync(out + "landing");
for (const file of readdirSync("assets/landing").filter((x) => x.endsWith(".webp"))) cp("assets/landing/" + file, out + "landing/" + file);
const words = {
  __SALE_EN__: selling ? "Athlete Lab has a free version and a paid one called Pro. You see the price, billing period and how to cancel before you pay." : "Athlete Lab is free today and takes no payments. The parts about Pro apply once it is on sale. You will see the price, billing period and how to cancel before you pay.",
  __SALE_TH__: selling ? "Athlete Lab มีแบบฟรีและแบบเสียเงินชื่อ Pro คุณจะเห็นราคา รอบบิล และวิธียกเลิกก่อนจ่าย" : "ตอนนี้ Athlete Lab ใช้ฟรีและไม่มีการเก็บเงิน ส่วนที่พูดถึง Pro ใช้เมื่อเปิดขาย คุณจะเห็นราคา รอบบิล และวิธียกเลิกก่อนจ่าย",
  __HOST_EN__: env("SITE_HOST") || "GitHub Pages",
  __HOST_TH__: env("SITE_HOST") || "GitHub Pages",
};
for (const file of ["privacy.html", "terms.html", "refund.html"]) write(out + file, read("src/" + file, "utf8").replace(/__[A-Z]+_(EN|TH)__/g, (key) => words[key]));
for (const file of [
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
])
  cp("assets/" + file, out + file);
for (const file of ["drive.webp", "welcome.webp", "share-th.jpg", "og-image.png"]) cp("assets/" + file, out + file);
cp(
  "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  out + "anton.woff2",
);
for (const lang of ["thai", "latin"])
  cp(
    "node_modules/@fontsource-variable/noto-sans-thai/files/noto-sans-thai-" +
      lang +
      "-wght-normal.woff2",
    out + lang + ".woff2",
  );
// Filmed repetitions made by scripts/clips.mjs; a move without one keeps its drawing.
mkdirSync(out + "moves", { recursive: true });
const moves = JSON.parse(read("assets/moves/moves.json", "utf8"));
for (const id of Object.keys(moves)) {
  if (!exercises[id]) throw Error("Clip for an unknown exercise: " + id);
  for (const file of [...(moves[id].still ? [] : [id + ".mp4"]), id + "-0.webp", id + "-1.webp"])
    cp("assets/moves/" + file, out + "moves/" + file);
}
for (const id of Object.keys(exercises)) if (!moves[id] && !drawn(id)) throw Error("No picture for " + id);
cp("vendor/pose.task", out + "vision/pose.task");
cp("vendor/embed.tflite",out+"vision/embed.tflite");
const photos = Object.fromEntries(readdirSync("assets/photos").sort().filter(x=>/^[a-z0-9]+\.webp$/.test(x)).map(x=>[x.slice(0,-5),read("assets/photos/"+x).toString("base64")]));
if(Object.keys(photos).length!==20)throw Error("Gallery incomplete");
write(out+"gallery.json",JSON.stringify(photos));
const mp = "node_modules/@mediapipe/tasks-vision/";
for (const name of readdirSync(mp + "wasm"))
  if (/\.(js|wasm)$/.test(name))
    cp(mp + "wasm/" + name, out + "vision/" + name);
write(
  out + "vision/vision.js",
  read(mp + "vision_bundle.mjs", "utf8")
    .replace(/\/\/# sourceMappingURL=.*/g, "")
    .trimEnd() + "\n",
);
write(
  out + "licenses.txt",
  [
    "@fontsource/anton",
    "@fontsource-variable/noto-sans-thai",
    "lucide-static",
    "zod",
    ...(origin ? ["@supabase/auth-js"] : []),
  ]
    .map(
      (n) =>
        n +
        "\n" +
        read("node_modules/" + n + "/LICENSE", "utf8").replace(/[ \t]+$/gm, ""),
    )
    .join("\n\n") +
    "\nMediaPipe Tasks Vision, MobileNet V3 Small Image Embedder and Pose Landmarker Full\n" +
    read("vendor/Apache-2.0.txt", "utf8"),
);
const studioClips = Object.fromEntries(
  readdirSync("assets/coach")
    .filter((f) => f.endsWith(".mp3"))
    .map((f) => [f.slice(0, -4), read("assets/coach/" + f).toString("base64")]),
);
const expected = Object.keys(script);
if(!Object.keys(exercises).every(id=>script[id]&&script["next_"+id]))throw Error("Missing exercise name or instructions");
if (
  Object.keys(studioClips).length !== expected.length ||
  !expected.every((id) => studioClips[id] && script[id])
)
  throw Error("Missing a recorded or spoken coaching cue");
write(out + "coach.json", JSON.stringify(studioClips));
const inEnglish = {
  name: "english",
  setup: (b) =>
    b.onLoad({ filter: /[\\/]src[\\/][^\\/]+\.js$/ }, ({ path }) => {
      const contents = translate(read(path, "utf8"), english, missing);
      // 0E3F is the baht sign, which stays.
      if (!missing.size && /[\u0e01-\u0e3a\u0e40-\u0e7f]/.test(contents)) throw Error("Thai text left in " + path);
      return { contents };
    }),
};
for (const [outfile, plugins, entry = "app"] of [["app.js", []], ["app.en.js", [inEnglish]], ["landing.js", [], "landing"], ...(origin ? [["cloud.js", [], "cloud"]] : [])])
  await build({
    entryPoints: [`src/${entry}.js`],
    define,
    bundle: true,
    format: "esm",
    outfile: out + outfile,
    target: "safari16",
    minify: true,
    external: ["./vision/vision.js", ...(entry === "app" ? ["./cloud.js"] : [])],
    plugins,
  });
if (missing.size) throw Error("No English for:\n" + [...missing].join("\n"));
const shipped = readdirSync(out, { recursive: true })
  .filter((x) => !["vision", "moves", "landing", ".nojekyll", "CNAME"].includes(x))
  .sort();
// The camera model is kept on first use. Share pictures are only for link previews.
const camera = shipped.filter((x) => x.startsWith("vision/")),
  // Only what the app itself opens. The pages around it need a connection.
  around = /^(share-|og-|landing|index\.html|en\.html|th\.html|404|robots|sitemap|privacy|terms|refund|_)/,
  files = shipped.filter((x) => !camera.includes(x) && !around.test(x));
const v = createHash("sha256");
for (const file of camera) v.update(read(out + file));
const h = createHash("sha256");
for (const file of [...files, "../src/sw.js"]) h.update(read(file.startsWith("../") ? "src/sw.js" : out + file));
const rev = h.digest("hex").slice(0, 14);
write(
  out + "sw.js",
  read("src/sw.js", "utf8")
    .replace("__REVISION__", rev)
    .replace("__VISION__", v.digest("hex").slice(0, 14))
    .replace("__CORE__", JSON.stringify(files)),
);
console.log("Offline bundle", rev, files.length, "assets");
