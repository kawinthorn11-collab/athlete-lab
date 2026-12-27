import test from "node:test";
import assert from "node:assert/strict";
import { trackMotion, reviewReps, tempo } from "../src/form.js";
// Feeds one squat angle every 100 ms. The counter confirms two samples after the return.
function play(id, angles) {
  const step = trackMotion(id), seen = [];
  let now = 1000, due = 0;
  for (const angle of angles) {
    const out = step(angle === null ? null : { angle, error: "", zone: angle >= 155 ? "start" : angle <= 115 ? "end" : "mid" }, (now += 100), due === 1);
    due = Math.max(0, due - 1);
    if (angle === 170 && seen.wait) { due = 1; seen.wait = false; }
    if (angle !== null && angle < 115) seen.wait = true;
    if (out.rep || out.short || out.fault) seen.push(out);
  }
  return seen;
}
const down = [170, 170, 150, 140, 130, 120, 110, 100, 100, 110, 130, 150, 170, 170, 170];

test("A squat is split into lowering, hold and lifting", () => {
  const [{ rep }] = play("squat", down);
  assert.deepEqual([rep.first, rep.hold, rep.second], [0.4, 0.3, 0.3]);
  assert.ok(rep.reach > 1.3 && rep.sway === 0);
  assert.equal(tempo("squat", rep).lower, 0.4);
  assert.equal(tempo("curl", rep).lower, 0.3, "a curl lowers last");
});
test("A short movement is reported and never becomes a rep", () => {
  const seen = play("squat", [170, 150, 135, 130, 140, 160, 170]);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].short, 63);
});
test("Losing the body midway drops the movement", () => {
  assert.deepEqual([...play("squat", [170, 140, 110, null, 110, 140, 170, 170])], []);
});
test("A fault must last and is told once", () => {
  const step = trackMotion("squat"), bad = { angle: 120, error: "เช็กแนวลำตัว" };
  const told = [0, 100, 300, 500, 600, 900].map((t) => step(bad, t).fault).filter(Boolean);
  assert.deepEqual(told, ["เช็กแนวลำตัว"]);
  step({ angle: 170, error: "", zone: "start" }, 1000);
  assert.equal([1100, 1700].map((t) => step(bad, t).fault).filter(Boolean).length, 1);
});
const rep = (x) => ({ first: 1.2, hold: 0.2, second: 1.2, reach: 1.2, sway: 4, gap: 0, ...x });
test("The review names only what was measured", () => {
  const says = (reps, ...more) => reviewReps("curl", reps, ...more).join(" ");
  assert.match(says([rep(), rep()]), /ไม่พบจุดที่ต่างกัน/);
  assert.match(says([rep({ sway: 22 })]), /แกว่ง/);
  assert.match(says([rep({ gap: 20 })]), /แขนซ้าย/);
  assert.match(says([rep({ second: 0.3 })]), /ผ่อนลงเร็ว/);
  assert.match(says([rep(), rep(), rep({ first: 2.4 }), rep({ first: 2.4 })]), /อาจเริ่มล้า/);
  assert.match(says([rep({ reach: 1.5 }), rep(), rep({ reach: 1 }), rep({ reach: 1 })]), /สั้นลง/);
  assert.match(says([], 2), /ไม่ถูกนับ/);
  assert.ok(reviewReps("curl", Array(5).fill(rep({ sway: 30, gap: 30, second: 0.2 })), 3, { x: 2 }).length <= 3);
  assert.doesNotMatch(says([rep()], 1, { x: 1 }), /ถูกต้อง|ปลอดภัย/);
});

import { makeHips, makeCounter, missing } from "../src/pose.js";
// A person facing the camera: only shoulders and hips are sure, knees are covered and feet are cut off.
const person = (hipY, { width = 0.2, size = 1, sure = 0.9 } = {}) => {
  const v = Array.from({ length: 33 }, () => ({ x: 0.5, y: 1.2, visibility: 0.05 }));
  const top = hipY - 0.3 * size;
  for (const [i, y] of [[11, top], [23, hipY]])
    for (const s of [0, 1]) v[i + s] = { x: 0.5 + (s ? -1 : 1) * width * size / 2, y, visibility: sure };
  return v;
};
function squats(frames, step = 60) {
  const hips = makeHips("squat"), counter = makeCounter();
  let now = 0, reps = 0, last;
  for (const f of frames) if (counter.update((last = hips(f, 640, 480, (now += step))), now).rep) reps++;
  return { reps, last };
}
const ramp = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n);
const cycle = [...Array(8).fill(0.55), ...ramp(0.55, 0.75, 15), ...Array(4).fill(0.75), ...ramp(0.75, 0.55, 15), ...Array(8).fill(0.55)];

test("Front squats count without knees or feet in the picture", () => {
  const { reps, last } = squats([...cycle, ...cycle, ...cycle].map((y) => person(y)));
  assert.equal(reps, 3);
  assert.ok(last.hip && last.front && !last.error);
  assert.deepEqual(missing("squat", person(0.55)), ["เข่า", "ข้อเท้า"]);
});
test("Small dips, jitter and stepping back are not squats", () => {
  assert.equal(squats([...ramp(0.55, 0.6, 12), ...ramp(0.6, 0.55, 12), ...ramp(0.55, 0.61, 12), ...ramp(0.61, 0.55, 12)].map((y) => person(y))).reps, 0);
  assert.equal(squats(Array.from({ length: 200 }, (_, i) => person(0.55 + Math.sin(i * 1.7) * 0.006))).reps, 0);
  const back = [...Array(10).fill(person(0.55)), ...ramp(1, 0.7, 20).map((size) => person(0.55 + (1 - size) * 0.25, { size }))];
  assert.equal(squats([...back, ...Array(80).fill(back.at(-1))]).last.zone, "start", "standing further away becomes the new start");
});
test("Hips moving without the shoulders are refused, other moves never use hips", () => {
  const slip = person(0.75);
  slip[11].y = slip[12].y = 0.25;
  assert.equal(squats([...Array(8).fill(person(0.55)), ...Array(5).fill(slip)]).reps, 0);
  assert.equal(makeHips("curl")(person(0.55), 640, 480, 0), null);
  assert.equal(makeHips("squat")(person(0.55, { sure: 0.1 }), 640, 480, 0), null);
});
