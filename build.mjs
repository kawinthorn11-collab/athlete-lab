import { script } from "./src/cues.js";
import { exercises } from "./src/training.js";
import { drawn } from "./src/figures.js";
import { build } from "esbuild";
import { email, issues } from "./src/contact.js";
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
const out = "docs/";
// GitHub Pages keeps the custom domain in docs/CNAME. A build must not drop it.
const domain = existsSync(out + "CNAME") && read(out + "CNAME");
rmSync(out, { recursive: true, force: true });
mkdirSync(out + "vision", { recursive: true });
write(out + ".nojekyll", "");
if (domain) write(out + "CNAME", domain);
const icons =
  "activity arrow-right arrow-up-right biceps-flexed book-open calendar-days calendar-range chart-no-axes-combined check chevron-down chevron-left chevron-right circle-check circle-help clock-3 dumbbell footprints heart-pulse history house layers-3 list-checks lock-keyhole minus move-right pause play plus scan-line settings-2 shield-check skip-forward sliders-horizontal timer user-round utensils volume-2 volume-x x camera trash-2 download upload refresh-cw menu notebook-text flame target info arrow-left".split(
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
const page = read("src/index.html", "utf8").replace("__ICONS__", sprite);
write(out + "index.html", page);
const english = JSON.parse(read("src/lang/en.json", "utf8")),
  missing = new Set();
const manifest = JSON.parse(read("src/app.webmanifest", "utf8"));
manifest.description = translateHtml(manifest.description, english, missing);
write(out + "app.en.webmanifest", JSON.stringify({ ...manifest, lang: "en", start_url: "./en.html" }));
write(
  out + "en.html",
  translateHtml(page, english, missing)
    .replace('<html lang="th">', '<html lang="en">')
    .replace("./app.js", "./app.en.js")
    .replace("./app.webmanifest", "./app.en.webmanifest")
    .replace("share-th.jpg", "share-en.jpg")
    .replace('property="og:url" content="https://athletelab.dev/"', 'property="og:url" content="https://athletelab.dev/en.html"')
    .replace('content="th_TH"', 'content="en_US"'),
);
for (const file of ["style.css", "app.webmanifest", "terms.html"])
  cp("src/" + file, out + file);
const mail = `<a href="mailto:${email}">${email}</a>`,
  board = (name) => `<a href="${issues}">${name}</a>`;
write(
  out + "privacy.html",
  read("src/privacy.html", "utf8")
    .replace("__CONTACT_TH__", email ? `อีเมล ${mail}` : `แจ้งเรื่องได้ที่ ${board("หน้ารับเรื่องบน GitHub")} หน้านี้เป็นสาธารณะ อย่าใส่ข้อมูลสุขภาพหรือข้อมูลส่วนตัว`)
    .replace("__CONTACT_EN__", email ? `Email ${mail}` : `Use the ${board("GitHub issues page")}. It is public, so do not post health or personal details.`),
);
for (const file of [
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
])
  cp("assets/" + file, out + file);
for (const file of ["drive.webp", "welcome.webp", "share-th.jpg", "share-en.jpg"]) cp("assets/" + file, out + file);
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
  ]
    .map(
      (n) =>
        n +
        "\n" +
        read("node_modules/" + n + "/LICENSE", "utf8").replace(/[ \t]+$/gm, ""),
    )
    .join("\n\n") +
    "\nMediaPipe Tasks Vision, MobileNet V3 Small Image Embedder and Pose Landmarker Full, Firebase JavaScript SDK\n" +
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
for (const [outfile, plugins] of [["app.js", []], ["app.en.js", [inEnglish]]])
  await build({
    entryPoints: ["src/app.js"],
    bundle: true,
    format: "esm",
    outfile: out + outfile,
    target: "safari16",
    minify: true,
    external: ["./vision/vision.js", "./cloud.js"],
    plugins,
  });
if (missing.size) throw Error("No English for:\n" + [...missing].join("\n"));
await build({
  entryPoints: ["src/cloud.js"],
  bundle: true,
  format: "esm",
  outfile: out + "cloud.js",
  target: "safari16",
  minify: true,
  legalComments: "none",
});
const shipped = readdirSync(out, { recursive: true })
  .filter((x) => !["vision", "moves", ".nojekyll", "CNAME"].includes(x))
  .sort();
// The camera model is kept on first use. Share pictures are only for link previews.
const camera = shipped.filter((x) => x.startsWith("vision/")),
  files = shipped.filter((x) => !camera.includes(x) && !x.startsWith("share-"));
const v = createHash("sha256");
for (const file of camera) v.update(read(out + file));
const h = createHash("sha256");
for (const file of [...files, "../src/sw.js"]) h.update(read(out + file));
const rev = h.digest("hex").slice(0, 14);
write(
  out + "sw.js",
  read("src/sw.js", "utf8")
    .replace("__REVISION__", rev)
    .replace("__VISION__", v.digest("hex").slice(0, 14))
    .replace("__CORE__", JSON.stringify(files)),
);
console.log("Offline bundle", rev, files.length, "assets");
