// Two devices and an account, as plain data. tests/cloud.py runs the same through the browser and a real database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, validate } from "../src/store.js";
import { attach, outbox, merge, agreed, print } from "../src/sync.js";
import { stillPro, coreMoves, grace } from "../src/plan.js";
import { series, sessionList } from "../src/training.js";

const start = Date.UTC(2027, 0, 1, 10), hour = 36e5;
const workout = (at, reps = 8) => ({ place: "gym", gear: ["db"], start: at, week: 1, kind: "A", easy: false, list: [...series.A], sets: [{ id: "squat", reps, kg: 10, rir: 3, index: 0 }], end: at + 1000, elapsed: 1000 });
const cloud = () => {
  const rows = new Map();
  return {
    rows,
    sync(db, user = "11111111-1111-4111-8111-111111111111") {
      if (db.sync?.user !== user) attach(db, user);
      // jsonb gives keys back in another order.
      const changed = merge(db, [...rows.values()].map((r) => ({ ...r, data: Object.fromEntries(Object.entries(r.data).reverse()) })));
      const sent = outbox(db);
      for (const r of sent) rows.set(r.id, structuredClone(r));
      agreed(db, sent);
      assert.equal(outbox(db).length, 0);
      validate(structuredClone(db)); // Still a log the app can save.
      return changed;
    },
  };
};
test("a guest's log and the account's log are added together, and nothing is lost or doubled", () => {
  const c = cloud(), a = fresh(), b = fresh();
  a.log = [workout(start)]; a.weights = [{ date: "2027-01-01", kg: 80 }]; a.meals = [{ date: "2027-01-01", id: 1 }, { date: "2027-01-01", id: 1 }]; a.profile.kg = 80;
  b.log = [workout(start + hour)]; b.cardio = [{ place: "gym", start, kind: "W", elapsed: 5000, end: start + 5000 }]; b.completeDays = ["2027-01-01"]; b.profile.age = 30;
  c.sync(a); c.sync(b); c.sync(a);
  for (const d of [a, b]) {
    assert.deepEqual(d.log.map((x) => x.start), [start, start + hour]);
    assert.equal(d.meals.length, 2); // Two equal meals are two meals.
    assert.deepEqual([d.cardio.length, d.weights.length, d.completeDays.length, d.profile.kg], [1, 1, 1, 80]);
  }
  assert.equal(c.sync(a), 0); assert.equal(c.sync(b), 0);
});
test("changes made offline wait, then win over an untouched copy; a deletion travels", () => {
  const c = cloud(), a = fresh(), b = fresh();
  a.log = [workout(start), workout(start + hour)]; c.sync(a); c.sync(b);
  b.log.pop(); b.log[0].sets[0].reps = 12; b.weights = [{ date: "2027-01-02", kg: 79 }]; // Offline.
  assert.equal(outbox(b).length, 3);
  c.sync(a); // The other device syncs in between and must not bring the old rows back over b's.
  c.sync(b); c.sync(a);
  assert.deepEqual(a.log.map((x) => x.sets[0].reps), [12]); assert.equal(a.weights[0].kg, 79);
  assert.equal(c.rows.get("s:" + (start + hour)).deleted, true);
});
test("edited on one device and deleted on the other: the edit stays", () => {
  const c = cloud(), a = fresh(), b = fresh();
  a.log = [workout(start)]; c.sync(a); c.sync(b);
  a.log = []; b.log[0].sets[0].reps = 11; c.sync(a); c.sync(b); c.sync(a);
  assert.equal(a.log[0].sets[0].reps, 11);
});
test("an edit made while rows are on their way is sent next time", () => {
  const a = fresh(); attach(a, "11111111-1111-4111-8111-111111111111"); a.weights = [{ date: "2027-01-01", kg: 80 }];
  const sent = outbox(a); a.weights[0].kg = 81; agreed(a, sent);
  assert.deepEqual(outbox(a).map((x) => [x.id, x.data.kg]), [["w:2027-01-01", 81]]);
});
test("a row this version cannot read is skipped, and never deleted from the account", () => {
  const a = fresh(); attach(a, "11111111-1111-4111-8111-111111111111");
  assert.equal(merge(a, [{ id: "s:5", data: { from: "a newer app" }, deleted: false }, { id: "z:1", data: {}, deleted: false }]), 0);
  assert.ok(outbox(a).every((x) => x.id === "p:me")); validate(structuredClone(a));
});
test("photos, heart rate and a workout in progress are never in the outbox", () => {
  const a = fresh(); attach(a, "11111111-1111-4111-8111-111111111111");
  a.photos = [{ date: "2027-01-01", data: "secret-photo" }]; a.pulse = [{ at: start, bpm: 99, source: "manual" }]; a.active = { secret: 1 };
  assert.doesNotMatch(JSON.stringify(outbox(a)), /secret|bpm/);
});
test("fingerprints ignore key order only", () => {
  assert.equal(print({ a: 1, b: [1, { c: 2, d: 3 }] }), print({ b: [1, { d: 3, c: 2 }], a: 1 }));
  assert.notEqual(print({ a: 1 }), print({ a: "1" })); assert.notEqual(print([1, 2]), print([2, 1]));
});
test("Pro without a connection lasts seven days, and not past the end of a cancelled plan", () => {
  const now = Date.UTC(2027, 0, 20), paid = { rows: [{ plan: "yearly", status: "active", ends_at: null }], at: now };
  assert.ok(stillPro(paid, now + grace - 1)); assert.ok(!stillPro(paid, now + grace)); assert.ok(!stillPro(null, now));
  assert.ok(!stillPro(paid, now - 3 * 864e5)); // A clock set back.
  const ending = { rows: [{ plan: "monthly", status: "cancelled", ends_at: new Date(now + 864e5).toISOString() }], at: now };
  assert.ok(stillPro(ending, now)); assert.ok(!stillPro(ending, now + 2 * 864e5));
});
test("Free can do every Week 1 session with any equipment", () => {
  for (const place of ["gym", "home"]) for (const gear of [[], ["db"], ["pull"], ["bar"], ["db", "bar", "pull"]]) for (const kind in series) for (const id of sessionList(kind, place, gear)) assert.ok(coreMoves.has(id), id);
  assert.ok(coreMoves.size < 40 && !coreMoves.has(undefined), String(coreMoves.size));
});
