// What the iPhone and the Mac tell each other. Pure logic: cloud.js does the sending.
// Same limits as `Signal` in ios/Shared/Core.swift.
export const liveLimit = 15000,
  lostLimit = 60000,
  heartbeat = 30000;
export function phoneView(phone, now) {
  if (!phone || phone.phase === "idle" || now - phone.at > 3 * heartbeat)
    return { on: false };
  const age = phone.measured == null ? null : now - phone.measured;
  const [state, label] =
    phone.phase === "paused"
      ? ["paused", "หยุดพัก"]
      : age === null
        ? ["waiting", "รอสัญญาณ"]
        : age <= liveLimit
          ? ["live", "สด"]
          : age <= lostLimit
            ? ["delayed", "ข้อมูลล่าช้า"]
            : ["lost", "ไม่มีสัญญาณ"];
  // An old value is never shown in place of a current one.
  const bpm = state === "live" || state === "delayed" ? phone.bpm : null;
  return { on: true, state, label, bpm, sets: phone.sets, time: phone.phase === "running" ? now - phone.start : null };
}
// Sends on a change, and now and then while active so the other side knows it is still there.
export function outbox() {
  let sent = "",
    at = 0;
  return (value, active, now) => {
    const key = JSON.stringify(value);
    if (now - at < 1000 || (key === sent && !(active && now - at >= heartbeat)))
      return false;
    sent = key;
    at = now;
    return true;
  };
}
// Decides when a local rest change is news for the other device. `end` is epoch ms, 0 is no rest.
export function restLink() {
  let known = 0;
  return {
    // null while paused, when the end time is not fixed
    step(end, now) {
      if (end === null) return null;
      const changed = Math.abs(end - known) > 1500,
        ranOut = !end && known <= now + 1500;
      known = changed ? end : known;
      return changed && !ranOut ? end : null;
    },
    adopt(end) {
      known = end;
    },
  };
}
// Live readings join the journal in time order, one per timestamp.
export function addBeats(pulse, beats) {
  const seen = new Set(pulse.map((x) => x.at));
  const fresh = beats.filter((x) => !seen.has(x.at) && seen.add(x.at));
  return fresh.length ? [...pulse, ...fresh].sort((a, b) => a.at - b.at) : pulse;
}
