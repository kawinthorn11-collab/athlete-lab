import { script } from "./src/cues.js";
import { exercises } from "./src/training.js";
import { build } from "esbuild";
import {
  readdirSync,
  readFileSync as read,
  writeFileSync as write,
  copyFileSync as cp,
  mkdirSync,
  rmSync,
} from "node:fs";
import { createHash } from "node:crypto";
const out = "docs/";
rmSync(out, { recursive: true, force: true });
mkdirSync(out + "vision", { recursive: true });
write(out + ".nojekyll", "");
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
write(
  out + "index.html",
  read("src/index.html", "utf8").replace("__ICONS__", sprite),
);
for (const file of ["style.css", "app.webmanifest"])
  cp("src/" + file, out + file);
for (const file of [
  "drive.png",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
])
  cp("assets/" + file, out + file);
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
cp("vendor/pose.task", out + "vision/pose.task");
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
    "\nMediaPipe Tasks Vision and Pose Landmarker Lite\n" +
    read("vendor/Apache-2.0.txt", "utf8"),
);
const studioClips = Object.fromEntries(
  readdirSync("assets/coach")
    .filter((f) => f.endsWith(".mp3"))
    .map((f) => [f.slice(0, -4), read("assets/coach/" + f).toString("base64")]),
);
const expected = [...Object.keys(exercises), "intro", "warm", "cool"];
if (
  Object.keys(studioClips).length !== expected.length ||
  !expected.every((id) => studioClips[id] && script[id])
)
  throw Error("Missing a recorded or spoken coaching cue");
write(out + "coach.json", JSON.stringify(studioClips));
await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  format: "esm",
  outfile: out + "app.js",
  target: "safari16",
  minify: true,
  external: ["./vision/vision.js"],
});
const files = readdirSync(out, { recursive: true })
  .filter((x) => x !== "vision" && x !== ".nojekyll")
  .sort();
const h = createHash("sha256");
for (const file of [...files, "../src/sw.js"]) h.update(read(out + file));
const rev = h.digest("hex").slice(0, 14);
write(
  out + "sw.js",
  read("src/sw.js", "utf8")
    .replace("__REVISION__", rev)
    .replace("__CORE__", JSON.stringify(files)),
);
console.log("Offline bundle", rev, files.length, "assets");
