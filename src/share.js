// A picture of one workout, drawn on this device: every stroke is one logged repetition.
// It leaves out weights lifted, heart rate, body weight and place. Nothing is sent until the person shares it.
import { exercises, titles } from "./training.js";
export const cardSize = [1080, 1920];
export function cardOf(a) {
  const rows = a.list
    .map((id, i) => ({ name: exercises[id][0], sets: a.sets.filter((s) => s.index === i).map((s) => ({ reps: s.reps, camera: !!s.counted })) }))
    .filter((r) => r.sets.length);
  const all = rows.flatMap((r) => r.sets),
    total = (sets) => sets.reduce((n, s) => n + s.reps, 0);
  return {
    title: a.kind === "Q" ? rows[0].name : titles[a.kind],
    rows,
    sets: all.length,
    reps: total(all),
    camera: total(all.filter((s) => s.camera)),
  };
}
// Two lines at most, broken where the longer line is shortest.
export function breakTitle(title) {
  const words = title.split(" "),
    cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  return cuts.sort((a, b) => Math.max(...a.map((x) => x.length)) - Math.max(...b.map((x) => x.length)))[0] || [title];
}
export async function drawCard(canvas, a, { date, time }) {
  const card = cardOf(a),
    [W, H] = cardSize,
    left = 84,
    wide = W - left * 2,
    facts = [[time, "เวลา"], [String(card.sets), "เซ็ตทั้งหมด"], [String(card.reps), "ครั้ง"]],
    camera = card.camera ? `กล้องช่วยนับ ${card.camera} ครั้ง` : "";
  await Promise.all([
    document.fonts.load("italic 100px Anton"),
    document.fonts.load("600 40px Lab", "เวลา"),
    document.fonts.load("600 40px Lab", "time"),
  ]);
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d"),
    text = (s, x, y, font, color, align = "left") => {
      g.font = font;
      g.fillStyle = color;
      g.textAlign = align;
      g.fillText(s, x, y);
    },
    // Shrink until it fits. Names and totals have no fixed length.
    fit = (s, room, size, font) => {
      g.font = font(size);
      return Math.min(size, Math.floor((size * room) / g.measureText(s).width));
    },
    anton = (n) => `italic 400 ${n}px Anton`,
    lab = (n) => `600 ${n}px Lab`;
  g.fillStyle = "#101211";
  g.fillRect(0, 0, W, H);
  // WebKit misplaces right-aligned Thai, so only Latin text is set from the right.
  text(date, left, 226, lab(38), "#afb5b0");
  text("Athlete Lab", W - left, 226, lab(38), "#f5f5eb", "right");
  // Stories cover the top and bottom of the picture, so everything sits between them.
  let y = 270;
  for (const line of breakTitle(card.title.toUpperCase())) {
    const size = fit(line, wide - 60, card.rows.length > 4 ? 250 : 320, anton);
    y += size * 1.06;
    text(line, left - 4, y, anton(size), "#f5f5eb");
  }
  const bottom = 1430,
    step = Math.min(230, (bottom - y - 70) / card.rows.length),
    top = bottom - step * card.rows.length,
    label = Math.min(40, step * 0.3),
    // One scale for every move, so a longer row is more work.
    pitch = Math.min(40, wide / Math.max(...card.rows.map(({ sets }) => sets.reduce((n, s) => n + s.reps, 0) + (sets.length - 1) * 1.6)));
  card.rows.forEach((row, i) => {
    const at = top + i * step,
      count = row.sets.map((s) => s.reps).join("  ");
    const room = fit(count, wide * 0.4, label, lab);
    text(count, W - left, at + label, lab(room), "#afb5b0", "right");
    text(row.name, left, at + label, lab(fit(row.name, wide * 0.55, label, lab)), "#f5f5eb");
    const tall = step * 0.4;
    let x = left;
    for (const set of row.sets) {
      g.fillStyle = set.camera ? "#bffa4b" : "#f5f5eb";
      for (let n = 0; n < set.reps; n++, x += pitch) g.fillRect(x, at + label * 1.5, pitch * 0.38, tall);
      x += pitch * 1.6;
    }
  });
  facts.forEach(([value, name], i) => {
    const x = left + wide * [0, 0.42, 0.7][i];
    text(value, x - 8, 1600, anton(fit(value, wide * 0.27, 120, anton)), "#f5f5eb");
    text(name, x, 1656, lab(34), "#afb5b0");
  });
  if (camera) {
    g.fillStyle = "#bffa4b";
    for (let n = 0; n < 3; n++) g.fillRect(left + n * 14, 1712, 7, 34);
    text(camera, left + 56, 1742, lab(34), "#bffa4b");
  }
  text("athletelab.dev", W - left, 1742, lab(34), "#f5f5eb", "right");
  return card;
}
export const cardFile = (canvas, name) =>
  new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(new File([b], name, { type: "image/png" })) : no(Error())), "image/png"));
