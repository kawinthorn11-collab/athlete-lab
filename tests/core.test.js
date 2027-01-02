import { test } from "node:test";
import assert from "node:assert/strict";
import { titles, exercises, series, dose, week, goalChoices, sports, swaps, available } from "../src/training.js";
import { food, menusOf, packIds, totals, kcal, planned, mealKind } from "../src/food.js";
import { draw, drawn } from "../src/figures.js";
import { readFileSync } from "node:fs";
const moves = JSON.parse(readFileSync(new URL("../assets/moves/moves.json", import.meta.url), "utf8"));
import {
  parseHR,
  validate,
  fresh,
  shift,
  offset,
  protect,
  pack,
  unpack,
} from "../src/store.js";
import { knee } from "../src/camera.js";
test("12 weekly prescriptions × both tracks keep Sunday free and allow recovery", () => {
  for (const split of [true, false])
    for (let n = 1; n <= 12; n++) {
      const plan = week(n, { split });
      assert.equal(plan.length, 7);
      assert.equal(plan.at(-1), "R");
      assert.ok(plan.every((k) => titles[k]));
      assert.equal(
        plan.filter((k) => series[k]).length,
        split && n > 4 ? 4 : 3,
      );
      assert.ok(dose(n, false).sets <= 3);
      assert.equal(dose(n, true).sets, 1);
      assert.equal(dose(n, false).sets, n % 4 ? 3 : 2);
      assert.equal(dose(n, false, true).sets, n % 4 ? 2 : 1);
      assert.equal(week(n, { days: 4, cardio: "walk" }).filter((k) => series[k]).length, 4);
      assert.ok(dose(n, false).rir >= 2);
    }
});
test("each move has a valid alternative, illustrated endpoints and breathing cues", () => {
  for (const id of [
    ...Object.keys(exercises),
    ...Object.values(series).flat(),
  ]) {
    const row = exercises[id];
    assert.equal(row.length, 9);
    assert.ok(exercises[row[8]] && row[8] !== id);
    if (moves[id]) {
      const [a, b] = [0, 1].map((n) => readFileSync(new URL(`../assets/moves/${id}-${n}.webp`, import.meta.url)));
      assert.ok(a.length > 1024 && b.length > 1024 && !a.equals(b), id);
    }
    if (!drawn(id)) {
      assert.ok(moves[id], "no picture for " + id);
      continue;
    }
    assert.notEqual(draw(id, 0), draw(id, 1));
    for (let t = 0; t <= 1; t += 0.1)
      assert.doesNotMatch(draw(id, t), /undefined|NaN/);
  }
});
test("meal totals for all days are in target range", () => {
  assert.equal(packIds("thai").length, 28);
  for (const m of menusOf("thai")) {
    const { protein, min, max } = totals(m);
    assert.ok(protein >= 115 && protein <= 145 && max > min && min > 0);
  }
});
test("the global library: 28 meals without prices, believable numbers, and a full day every day", () => {
  const ids = packIds("global");
  assert.equal(ids.length, 28);
  assert.equal(new Set(ids.map((i) => food[i][0])).size, 28);
  for (const i of ids) {
    const [, , protein, price] = food[i];
    assert.ok(price === null && mealKind(i) && kcal[i][0] < kcal[i][1] && protein * 4 <= kcal[i][0], food[i][0]);
  }
  for (const m of menusOf("global")) assert.ok(m.every((i) => ids.includes(i)));
  for (let day = 0; day < 7; day++) {
    const plain = planned(day, false, "global"), bulk = planned(day, true, "global");
    assert.ok(plain.protein >= 130 && plain.protein <= 165 && plain.low >= 1600, JSON.stringify(plain));
    assert.ok(bulk.low - plain.low >= 350 && !plain.max && !bulk.max);
  }
});
test("local calendar including year boundary", () => {
  assert.equal(shift("2026-12-28", 6), "2027-01-03");
  assert.equal(offset("2026-12-28", "2027-01-03"), 6);
});
test("only ordered workout samples with explicit timezone", () => {
  const iso = (n) => new Date(Date.now() - n).toISOString();
  const row = (n) =>
    iso(n) + "," + String(20 + Math.floor(Math.random() * 200));
  const csv = (...rows) => ["time,bpm", ...rows].join("\n");
  const good = row(3000);
  assert.equal(parseHR(csv(good, row(2000))).length, 2);
  for (const invalid of [
    "",
    csv(good, good),
    csv(row(1), good),
    csv(row(86400000), good),
    csv("BAD,data"),
    csv(row(-120000)),
    csv(good + ",more"),
    csv(good.replace("Z", "")),
    csv(iso(0) + ",0"),
  ])
    assert.throws(() => parseHR(invalid));
});
test("reject untrusted backups, wrong fields, and out of range data", () => {
  assert.deepEqual(validate(fresh()), fresh());
  assert.throws(() => validate({ ...fresh(), log: [{}] }));
  assert.throws(() => validate({ ...fresh(), secret: "x" }));
  assert.throws(() =>
    validate({
      ...fresh(),
      photos: [{ date: "2025-01-01", data: "javascript:bad" }],
    }),
  );
  assert.throws(() => validate({ ...fresh(), timer: {} }));
  assert.throws(() => validate({ ...fresh(), pulse: [{ source: "live" }] }));
});
test("encrypted backup round trip with an ephemeral key", async () => {
  const password = crypto.randomUUID(),
    data = fresh();
  await protect(password);
  const out = await pack(data);
  assert.equal(out.sealed, 1);
  assert.deepEqual(await unpack(out, password), data);
  await assert.rejects(unpack(out, crypto.randomUUID()));
});
test("pose geometry rejects occlusion and respects pixel aspect", () => {
  const landmarks = [];
  assert.equal(knee(landmarks, 600, 300), null);
  const point = (x, y) => ({ x, y, visibility: 1 });
  landmarks[23] = point(0.5, 0.25);
  landmarks[25] = point(0.5, 0.5);
  landmarks[27] = point(0.75, 0.5);
  assert.equal(knee(landmarks, 600, 300).angle, 90);
  landmarks[27].visibility = 0.1;
  assert.equal(knee(landmarks, 600, 300), null);
});
import { sessionList, alternatives } from "../src/training.js";
test("every home kit combination keeps bench and missing gear out of the session", () => {
  for (let mask = 0; mask < 8; mask++) {
    const gear = ["db", "pull", "bar"].filter((_, i) => mask & (1 << i));
    for (const k of Object.keys(series)) {
      const plan = sessionList(k, "home", gear);
      assert.equal(plan.length, 5);
      assert.equal(new Set(plan).size, 5);
      for (const id of plan) {
        const substitutes = alternatives(id, "home", gear);
        assert.ok(substitutes.length);
        for (const chosen of [id, ...substitutes]) {
          const equip = exercises[chosen][2];
          assert.ok(!equip.includes("ม้านั่ง"));
          if (!gear.includes("db")) assert.ok(!equip.includes("ดัมบ์เบล"));
          if (!gear.includes("pull")) assert.ok(!equip.includes("บาร์โหน"));
          if (!gear.includes("bar")) assert.ok(!equip.includes("บาร์เบล"));
        }
      }
    }
  }
});
import { poseAt } from "../src/figures.js";
import { script } from "../src/cues.js";
test("a breathing cue and a unique clip for every exercise", async () => {
  const fs = await import("node:fs/promises");
  const clips = new Set();
  for (const id of Object.keys(script)) {
    assert.ok(script[id]);
    if (exercises[id]) {
      assert.match(script[id], /inhale|breathe in/i);
      assert.match(script[id], /exhale|breathe out/i);
    }
    const bytes = await fs.readFile(
      new URL("../assets/coach/" + id + ".mp3", import.meta.url),
    );
    assert.ok(bytes.length > 1024);
    clips.add(bytes.toString("base64"));
  }
  assert.equal(clips.size, 184);
});
test("exercise geometry keeps forearms intact, feet planted and joints in view", () => {
  const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const id of Object.keys(exercises).filter(drawn)) {
    const start = poseAt(id, 0);
    for (let n = 0; n <= 100; n++) {
      const pose = poseAt(id, n / 100);
      for (const [x, y] of pose.filter((p) => p.length))
        assert.ok(x >= 0 && x <= 200 && y >= 0 && y <= 150, id);
      if (
        [
          "curl",
          "barcurl",
          "squeeze",
          "row",
          "thigh",
          "press",
          "pullover",
          "kneePush",
          "wall",
          "assisted",
          "reverse",
          "w",
        ].includes(id)
      ) {
        assert.ok(
          Math.abs(length(pose[6], pose[7]) - length(start[6], start[7])) < 0.3,
          id,
        );
      }
      if (!["raise", "seated", "bird", "step"].includes(id))
        assert.deepEqual(pose[4], start[4]);
      if(id==="step"){
        assert.ok(pose[9][0]-pose[4][0]>=49);
        assert.ok(pose[9][1]===134||pose[4][1]===134);
        assert.ok(n<50?pose[4][0]===60:pose[9][0]===146)
      }
      if (["wall", "assisted", "kneePush","pushup"].includes(id))
        assert.deepEqual(pose[7], start[7]);
      if (["squat", "air", "hinge", "freehinge"].includes(id))
        assert.ok(Math.abs(length(pose[2], pose[3]) - 28.65) < 0.15);
    }
  }
});
test("backups cannot insert mismatched lifts or duplicate measurements", () => {
  const d = fresh(),
    now = Date.now() - 1000;
  const s = {
    start: now,
    week: 1,
    kind: "A",
    easy: true,
    list: series.A,
    sets: [{ index: 0, reps: 6, kg: 0, rir: 3, id: series.A[0] }],
    end: now,
    elapsed: 0,
  };
  d.log.push(s);
  assert.ok(validate(d));
  s.sets[0].id = series.A[1];
  assert.throws(() => validate(d));
  s.sets[0].id = series.A[0];
  s.sets.push(s.sets[0]);
  assert.throws(() => validate(d));
  s.sets.pop();
  const sample = {
    at: now,
    bpm: 20 + Math.floor(Math.random() * 200),
    source: "imported",
  };
  d.pulse.push(sample, sample);
  assert.throws(() => validate(d));
});
test("the weekend and cardio days follow the chosen cardio, without a ball unless it was chosen", () => {
  for (const goal of goalChoices)
    for (const [cardio, [kind]] of Object.entries(sports))
      for (const days of [3, 4])
        for (let n = 1; n <= 12; n++) {
          const plan = week(n, { goal, cardio, days });
          assert.equal(plan.filter((k) => series[k]).length, days);
          assert.ok(plan.every((k) => series[k] || ["R", "W", kind].includes(k)));
          if (n % 4) assert.equal(plan[5], kind);
          assert.equal(plan.includes("C"), cardio === "ball" && n % 4 > 0);
        }
});
test("a swap never leaves the muscle group or needs missing equipment, and a gym offers every kind", () => {
  for (const id of ["squat", "floor", "hinge", "curl"]) {
    const all = swaps(id, "gym", []);
    assert.ok(all.length > 2 && !all.includes(id) && new Set(all).size === all.length, id);
    assert.ok(swaps(id, "home", []).every((k) => available(k, "home", [])));
  }
});
test("plans from before the cardio choice keep their week", () => {
  for (const goal of [undefined, "strong", "muscle", "lean", "ball"])
    for (let n = 1; n <= 12; n++) {
      const plan = week(n, { goal });
      assert.equal(plan.filter((k) => series[k]).length, 3);
      assert.equal(plan.includes("C"), (!goal || goal === "ball") && n % 4 > 0);
      assert.equal(plan.filter((k) => k === "W").length + plan.filter((k) => k === "C").length, goal === "lean" ? 3 : 2);
      if (!goal) assert.deepEqual(plan, week(n, {}));
    }
});
test("a plan can start on any day, and then runs exactly as it does from a Monday", () => {
  const run = (first, split) => Array.from({ length: 12 }, (_, i) => week(i + 1, { split, goal: "lean", first })).flat();
  for (const split of [true, false])
    for (let first = 0; first < 7; first++) {
      const days = run(first, split);
      assert.equal(days.length, 84);
      assert.ok(days.slice(0, first).every((k) => k === "R"));
      assert.ok(series[days[first]], "the first day is a workout");
      assert.deepEqual(days.slice(first), run(0, split).slice(0, 84 - first));
    }
});
test("a saved goal is checked and an old log without one still opens", () => {
  const old = fresh();
  assert.doesNotThrow(() => validate(old));
  assert.doesNotThrow(() => validate({ ...old, profile: { ...old.profile, goal: "lean", first: 5, cardio: "cycle", days: 4, level: "starter", height: 170.5, sex: "f", pack: "global" } }));
  assert.throws(() => validate({ ...old, profile: { ...old.profile, goal: "fly" } }));
  assert.throws(() => validate({ ...old, profile: { ...old.profile, cardio: "golf" } }));
  assert.throws(() => validate({ ...old, profile: { ...old.profile, first: 7 } }));
});
