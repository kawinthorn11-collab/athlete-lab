// Cuts each 15 second recording into one repetition that loops, without sound.
// usage: node scripts/clips.mjs [id ...]   reads .local/clips/raw, writes assets/moves
import { execFileSync as run } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const raw = ".local/clips/raw/", out = "assets/moves/", W = 90, H = 160, FPS = 24;
// Moves whose first half is the breath in (lowering); the others start with the breath out.
const lowers = "squat floor hinge wall pullover split air kneePush freehinge lunge sumo lateral pushup barRdl ankle benchPress incline floorFly triExt skull inclinePush pike dbLunge bulgarian sumoDb frontSquat slRdl legRaise sideBend".split(" ");
// Lying moves use a wide crop starting at this row; [start, end] seconds limits the search.
const wide = { floor: 190, bridge: 250, pullover: 215, cat: 240, bird: 250, deadbug: 230, w: 250, kneePush: 230, reverse: 230, pushup: 230 };
// The second set was filmed from one framing, so its lying moves share a row.
for (const id of "benchPress floorFly skull pike superman hipThrust clam donkey hydrant sideLeg crunch revCrunch bicycle climber shoulderTap heelTap legRaise pushup kneePush".split(" ")) wide[id] = 197;
const only = { barRow: [6.8, 15], cat: [4, 15], air: [5.5, 13], curlUp: [5.5, 15], press: [5.5, 15], thigh: [5, 15] };
// Moves where the arms cross the body fool the measurement: [start, turn, end] seen by eye.
const seen = { dbLunge: [0.4, 2.6, 4.5], floor: [10.33, 12.4, 14.92], pullover: [11, 13.35, 14.95], slRdl: [5.2, 8, 9.9], shoulderTap: [3.4, 4.5, 5], heelTap: [0, 1.2, 2], twist: [3.5, 4.4, 5.25], march: [4, 4.5, 5.05], assisted: [1, 2.4, 3.9] };
// The second set leaves room around the athlete: standing moves are cropped to him.
const roomy = "incline frontRaise triExt kickback inclinePush dbRow chestRow pullup chinup conc stepUp dbLunge bulgarian sumoDb frontSquat slRdl barDead twist sideBend skater march step barRdl rear assisted".split(" ");
// These play to the turn and back again, because the filmed return does not meet the start.
const mirror = "heelTap march twist shoulderTap assisted".split(" ");
const ids = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const book = existsSync(out + "moves.json") ? JSON.parse(readFileSync(out + "moves.json", "utf8")) : {};
for (const id of ids) {
  const file = raw + id + ".mp4";
  const px = run("ffmpeg", ["-v", "error", "-i", file, "-vf", `scale=${W}:${H},format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1e9 });
  const n = px.length / (W * H);
  const diff = (a, b) => { let s = 0; for (let i = 0; i < W * H; i++) s += Math.abs(px[a * W * H + i] - px[b * W * H + i]); return s / (W * H); };
  const [from, to] = (only[id] || [0, 15]).map((s) => Math.min(n - 1, Math.round(s * FPS)));
  const ref = [];
  for (let i = from; i <= to; i++) ref[i] = diff(from, i);
  const peak = Math.max(...ref.slice(from));
  // How far each frame has travelled from the resting picture (0) to the farthest picture (1).
  const top = ref.indexOf(peak), size = W * H, way = new Float32Array(size), go = [];
  let len = 0;
  for (let i = 0; i < size; i++) { way[i] = px[top * size + i] - px[from * size + i]; len += way[i] ** 2; }
  for (let k = from; k <= to; k++) { let s = 0; for (let i = 0; i < size; i++) s += (px[k * size + i] - px[from * size + i]) * way[i]; go[k] = s / len; }
  let best;
  for (let a = from; a < to - 48; a += 2) {
    if (go[a] > 0.2) continue;
    for (let b = a + 48; b <= Math.min(to, a + 160); b += 2) {
      if (go[b] > 0.2) continue;
      let turn = a;
      for (let k = a; k <= b; k++) if (go[k] > go[turn]) turn = k;
      if (go[turn] < 0.7) continue;
      // One repetition only: after the turn it may not come back and leave again.
      let low = 9e9, again = false;
      for (let k = turn; k <= b; k++) { low = Math.min(low, go[k]); if (go[k] > low + 0.3) again = true; }
      if (again) continue;
      const score = diff(a, b) / peak + Math.abs((turn - a) / (b - a) - 0.5) * 0.2 + (b - a) / 1500 - go[turn] * 0.3;
      if (!best || score < best.score) best = { score, a, b, turn, seam: diff(a, b) };
    }
  }
  if (seen[id]) { const [a, turn, b] = seen[id].map((s) => Math.min(n - 1, Math.round(s * FPS))); best = { a, b, turn, seam: diff(a, b) }; }
  if (!best) { console.log(id, "NO LOOP", go.filter((_, k) => k % 12 === 0).map((x) => x.toFixed(1)).join(" ")); continue; }
  let crop = id in wide ? `crop=360:288:0:${wide[id]}` : "null";
  if (roomy.includes(id)) {
    let l = W, r = 0, t = H, d = 0;
    for (let k = best.a; k <= best.b; k += 3)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
        if (px[k * size + y * W + x] > 125) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); d = Math.max(d, y); }
    // 7 small pixels (28 real ones) of margin keep dark dumbbells and bars inside.
    const h = Math.min(H, Math.max(d - t + 15, ((r - l + 17) * 16) / 9, 88)), w = (h * 9) / 16;
    const at = (mid, size, max) => Math.round(Math.max(0, Math.min(max - size, mid - size / 2)) * 4);
    crop = `crop=${Math.round(w * 2) * 2}:${Math.round(h * 2) * 2}:${at((l + r) / 2, w, W)}:${at((t + d) / 2, h, H)},scale=360:640`;
  }
  run("ffmpeg", ["-v", "error", "-y", "-ss", best.a / FPS, "-i", file, "-frames:v", mirror.includes(id) ? 2 * (best.turn - best.a) : best.b - best.a, "-an", "-vf", mirror.includes(id) ? `trim=end_frame=${best.turn - best.a},${crop},split[a][b];[b]reverse[c];[a][c]concat=n=2${id === "march" ? ",setpts=1.8*PTS" : ""}` : crop, "-fps_mode", "vfr", "-c:v", "libx264", "-preset", "veryslow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-map_metadata", "-1", out + id + ".mp4"].map(String));
  // Picture 0 is the end of the breath in, picture 1 the end of the breath out, as in the drawings.
  const down = lowers.includes(id);
  for (const [name, at] of [[down ? 1 : 0, best.a], [down ? 0 : 1, best.turn]])
    run("ffmpeg", ["-v", "error", "-y", "-ss", at / FPS, "-i", file, "-frames:v", 1, "-vf", crop + ",scale=iw*2/3:-2", "-c:v", "libwebp", "-quality", 72, "-map_metadata", "-1", `${out}${id}-${name}.webp`].map(String));
  book[id] = { turn: mirror.includes(id) ? 0.5 : +((best.turn - best.a) / (best.b - best.a)).toFixed(3), down, wide: id in wide };
  console.log(id, (best.a / FPS).toFixed(2), "to", (best.b / FPS).toFixed(2), "turn", book[id].turn, "seam", best.seam.toFixed(2), "peak", peak.toFixed(1));
}
writeFileSync(out + "moves.json", JSON.stringify(Object.fromEntries(Object.entries(book).sort()), null, 1) + "\n");
