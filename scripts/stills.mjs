// Cuts a two-panel picture into the two ends of a move.
// usage: node scripts/stills.mjs id ...   reads .local/clips/stills, writes assets/moves
import { execFileSync as run } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const raw = ".local/clips/stills/", out = "assets/moves/", W = 1752, H = 2336, s = 8;
const plan = JSON.parse(readFileSync(".local/clips/still-prompts.json", "utf8"));
// Moves best recognised by the low position in lists.
const low = "closePush inclinePush pike frontSquat dbLunge bulgarian sumoDb slRdl barDead barRdl pushup kneePush twist sideBend skater floorFly needle ankle".split(" ");
const book = JSON.parse(readFileSync(out + "moves.json", "utf8"));
for (const id of process.argv.slice(2)) {
  if (book[id] && !book[id].still) { console.log(id, "keeps its clip"); continue; }
  const file = raw + id + ".img", wide = plan[id].kind === "wide";
  const w = W / s, h = H / s;
  const px = run("ffmpeg", ["-v", "error", "-i", file, "-vf", `scale=${w}:${h},format=gray`, "-frames:v", "1", "-f", "rawvideo", "-"], { maxBuffer: 1e8 });
  let boxes;
  if (wide) boxes = [0, 1].map((n) => [12, n * 1168 + 12, 1728, 1144]);
  else {
    // One window for both panels, from the highest to the lowest bright thing (skin, top, shoes).
    let top = h, bottom = 0;
    for (let y = 2; y < h - 2; y++) {
      let lit = 0;
      for (let x = 2; x < w - 2; x++) if (Math.abs(x - w / 2) > 4 && px[y * w + x] > 105) lit++;
      if (lit > 1) { top = Math.min(top, y); bottom = y; }
    }
    top = Math.max(12, top * s - 110); bottom = Math.min(H - 12, bottom * s + 90);
    const tall = Math.min(H - 24, Math.max(1500, bottom - top)), y = Math.max(12, Math.min(H - 12 - tall, (top + bottom - tall) / 2));
    boxes = [0, 1].map((n) => [n * 876 + 14, Math.round(y), 848, Math.round(tall / 2) * 2]);
  }
  boxes.forEach(([x, y, bw, bh], n) =>
    run("ffmpeg", ["-v", "error", "-y", "-i", file, "-vf", `crop=${bw}:${bh}:${x}:${y},scale=${wide ? "540:-2" : "-2:720"}`, "-c:v", "libwebp", "-quality", "74", "-map_metadata", "-1", `${out}${id}-${n}.webp`]));
  book[id] = { still: true, down: low.includes(id), wide };
  console.log(id, boxes[0].join(" "));
}
writeFileSync(out + "moves.json", JSON.stringify(Object.fromEntries(Object.entries(book).sort()), null, 1) + "\n");
