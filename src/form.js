// Reads how a rep was moved from the same projected angles the counter uses.
// It describes what one camera saw. It never says that a movement is correct or safe.
import { spans, tracks } from "./pose.js";

// Groups that lower the weight or the body first. The others lift first.
const lowersFirst = ["squat", "split", "hinge", "push", "overhead"];
// Upright groups where a moving trunk usually means momentum.
const upright = ["curl", "press", "raise", "row"];
const round = (x) => Math.round(x * 10) / 10;

export function progress(group, angle) {
  const [from, to] = spans[group];
  return (angle - from) / (to - from);
}
export function trackMotion(id) {
  const group = tracks[id];
  let armed, left, reached, lastEnd, peak, trunk, gap, ready, fault, faultAt, told;
  const clear = () => {
    armed = false;
    left = reached = lastEnd = null;
    peak = gap = 0;
    trunk = [];
  };
  clear();
  return (info, now, counted) => {
    if (!info || info.error) {
      clear();
      ready = null;
      if (info?.error !== fault) [fault, faultAt, told] = [info?.error, now, false];
      // One wrong frame is noise. A fault is told once each time it lasts.
      if (fault && !told && now - faultAt > 400) {
        told = true;
        return { at: null, fault };
      }
      return { at: null };
    }
    fault = null;
    // The counter's zones set the timing: in a press the elbow angle alone starts late.
    const at = info.zone === "start" ? 0 : progress(group, info.angle),
      out = { at: Math.max(0, Math.min(1.25, at)) };
    if (info.zone !== "start") {
      if (!armed) return out;
      left ??= now;
      if (at > peak) {
        peak = at;
        gap = info.other == null ? 0 : info.angle - info.other;
      }
      if (info.trunk != null) trunk.push(info.trunk);
      if (info.zone === "end") {
        reached ??= now;
        lastEnd = now;
      }
    } else {
      if (reached)
        ready = {
          first: round((reached - left) / 1000),
          hold: round((lastEnd - reached) / 1000),
          second: round((now - lastEnd) / 1000),
          reach: peak,
          sway: upright.includes(group) && trunk.length ? Math.round(Math.max(...trunk) - Math.min(...trunk)) : 0,
          gap: Math.round(gap),
        };
      else if (peak > 0.4) out.short = Math.round(peak * 100);
      clear();
      armed = true;
    }
    if (counted && ready) {
      out.rep = ready;
      ready = null;
    }
    return out;
  };
}
export function tempo(id, rep) {
  const down = lowersFirst.includes(tracks[id]);
  return { lower: down ? rep.first : rep.second, lift: down ? rep.second : rep.first, hold: rep.hold };
}
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
// At most three plain observations, the most useful first.
export function reviewReps(id, reps, shorts = 0, faults = {}) {
  const says = [];
  const [fault, times] = Object.entries(faults).sort((a, b) => b[1] - a[1])[0] ?? [];
  if (fault) says.push(`${fault} (พบ ${times} ช่วง)`);
  if (shorts) says.push(`มี ${shorts} ครั้งที่ขยับไม่ถึงระยะนับ จึงไม่ถูกนับ`);
  if (!reps.length) return says;
  const swung = reps.filter((r) => r.sway > 15).length,
    uneven = reps.filter((r) => Math.abs(r.gap) > 12);
  if (swung) says.push(`ลำตัวแกว่งเกิน 15° ใน ${swung} ครั้ง ลองลดน้ำหนักหรือทำช้าลง`);
  if (uneven.length) says.push(`แขน${median(uneven.map((r) => r.gap)) > 0 ? "ซ้าย" : "ขวา"}ยกสูงกว่าอีกข้างใน ${uneven.length} ครั้ง`);
  const lower = median(reps.map((r) => tempo(id, r).lower));
  if (lower < 0.6) says.push(`ช่วงผ่อนลงเร็ว ราว ${lower} วินาที ลองผ่อนช้าลง`);
  if (reps.length >= 4) {
    const time = (r) => r.first + r.second,
      begin = (time(reps[0]) + time(reps[1])) / 2,
      end = (time(reps.at(-1)) + time(reps.at(-2))) / 2;
    if (begin > 0 && end / begin > 1.35) says.push(`สองครั้งท้ายช้าลงราว ${Math.round((end / begin - 1) * 100)}% อาจเริ่มล้า`);
    const best = Math.max(...reps.map((r) => r.reach)),
      last = (reps.at(-1).reach + reps.at(-2).reach) / 2;
    if (last < best * 0.8) says.push("ช่วงการขยับสั้นลงในสองครั้งท้าย");
  }
  return says.length ? says.slice(0, 3) : ["ไม่พบจุดที่ต่างกันชัดในส่วนที่กล้องวัดได้"];
}
