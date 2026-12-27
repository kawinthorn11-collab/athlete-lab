import test from "node:test";
import assert from "node:assert/strict";
import { phoneView, outbox, restLink, addBeats } from "../src/live.js";
const now = 1_800_000_000_000;
const phone = (x) => ({ bpm: 89, measured: now - 5000, phase: "running", sets: 1, start: now - 60000, at: now - 1000, ...x });

test("Only a recent reading is live and an old one is never shown", () => {
  assert.deepEqual(phoneView(phone(), now), { on: true, state: "live", label: "สด", bpm: 89, sets: 1, time: 60000 });
  assert.equal(phoneView(phone({ measured: now - 30000 }), now).state, "delayed");
  assert.equal(phoneView(phone({ measured: now - 61000 }), now).bpm, null);
  assert.equal(phoneView(phone({ measured: null, bpm: null }), now).state, "waiting");
  assert.equal(phoneView(phone({ phase: "paused" }), now).bpm, null);
  assert.equal(phoneView(phone({ at: now - 91000 }), now).on, false);
  assert.equal(phoneView(phone({ phase: "idle" }), now).on, false);
  assert.equal(phoneView(null, now).on, false);
});
test("Sends changes at most once a second, with a heartbeat only while active", () => {
  const due = outbox();
  assert.equal(due({ reps: 1 }, true, now), true);
  assert.equal(due({ reps: 2 }, true, now + 500), false);
  assert.equal(due({ reps: 2 }, true, now + 1000), true);
  assert.equal(due({ reps: 2 }, true, now + 30000), false);
  assert.equal(due({ reps: 2 }, true, now + 31000), true);
  assert.equal(due({ reps: 2 }, false, now + 90000), false);
});
test("Rest changes cross once and never echo", () => {
  const rest = restLink(), end = now + 75000;
  assert.equal(rest.step(0, now), null);
  assert.equal(rest.step(end, now), end);
  assert.equal(rest.step(end + 40, now + 500), null, "clock jitter");
  assert.equal(rest.step(end + 30000, now + 1000), end + 30000, "more rest");
  assert.equal(rest.step(null, now + 2000), null, "paused");
  assert.equal(rest.step(0, now + 5000), 0, "skipped");
  rest.adopt(end);
  assert.equal(rest.step(end, now + 6000), null, "came from the phone");
  assert.equal(rest.step(0, end), null, "ran out on both");
  assert.equal(rest.step(end + 90000, end + 5000), end + 90000);
});
test("Beats join the journal once and in order", () => {
  const at = (x) => ({ at: x, bpm: 80, source: "imported" });
  assert.deepEqual(addBeats([at(1), at(5)], [at(3), at(5), at(3), at(9)]).map((x) => x.at), [1, 3, 5, 9]);
});
