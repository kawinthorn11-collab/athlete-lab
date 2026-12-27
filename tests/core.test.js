import { test } from "node:test";
import assert from "node:assert/strict";
import { titles, exercises, series, dose, week } from "../src/training.js";
import { food, menus, totals } from "../src/food.js";
import { draw } from "../src/figures.js";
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
      const plan = week(n, split);
      assert.equal(plan.length, 7);
      assert.equal(plan.at(-1), "R");
      assert.ok(plan.every((k) => titles[k]));
      assert.equal(
        plan.filter((k) => series[k]).length,
        split && n > 4 ? 4 : 3,
      );
      assert.ok(dose(n, false).sets <= 3);
      assert.equal(dose(n, true).sets, 1);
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
    assert.notEqual(draw(id, 0), draw(id, 1));
    for (let t = 0; t <= 1; t += 0.1)
      assert.doesNotMatch(draw(id, t), /undefined|NaN/);
  }
});
test("meal totals for all days are in target range", () => {
  assert.ok(food.length >= 25);
  assert.equal(menus.length, 7);
  for (const m of menus) {
    const { protein, min, max } = totals(m);
    assert.ok(protein >= 115 && protein <= 145 && max > min && min > 0);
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
