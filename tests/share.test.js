import test from "node:test";
import assert from "node:assert/strict";
import { breakTitle, cardOf } from "../src/share.js";
const set = (index, reps, more = {}) => ({ id: "x", index, reps, kg: 40, rir: 2, at: 1, ...more });
test("the workout picture counts what was logged and leaves skipped moves out", () => {
  const card = cardOf({ kind: "A", list: ["squat", "floor", "row"], sets: [set(0, 10, { counted: true }), set(0, 8), set(2, 12)] });
  assert.deepEqual(card.rows.map((r) => r.name), ["Goblet Squat", "One-arm Row"]);
  assert.deepEqual([card.title, card.sets, card.reps, card.camera], ["Full Body A", 3, 30, 10]);
  assert.ok(!JSON.stringify(card).includes("40"), "no weight in the picture");
});
test("a single drill is named after the move, and long titles break evenly", () => {
  assert.equal(cardOf({ kind: "Q", list: ["curl"], sets: [set(0, 5)] }).title, "Hammer Curl");
  assert.deepEqual(breakTitle("FULL BODY A"), ["FULL", "BODY A"]);
  assert.deepEqual(breakTitle("SQUAT"), ["SQUAT"]);
});
