import test from "node:test";
import assert from "node:assert/strict";
import { unsaved } from "../src/keep.js";
const at = (...ends) => ends.map((end) => ({ end }));
test("the backup reminder speaks at three sessions no file holds", () => {
  assert.equal(unsaved(at(1, 2), 0, 0, 9), 0);
  assert.equal(unsaved(at(1, 2, 3), 0, 0, 9), 3);
  assert.equal(unsaved(at(1, 2, 3), 3, 0, 9), 0);
  assert.equal(unsaved(at(1, 2, 3, 4, 5, 6), 3, 0, 9), 3);
  assert.equal(unsaved(at(1, 2, 3), 0, 10, 9), 0);
  assert.equal(unsaved(at(1, 2, 3), 0, 9, 9), 3);
});
