// Past daily values exported by the iPhone app. Nothing here is live.
import { shift, offset, dayKey } from "./store.js";
// name, unit, drawn as bars from zero
export const healthInfo = {
  rhr: ["ชีพจรขณะพัก (RHR)", "BPM"],
  hrv: ["HRV (SDNN)", "ms"],
  resp: ["อัตราการหายใจ", "ครั้ง/นาที"],
  sleep: ["การนอน", "ชม.", true],
  steps: ["จำนวนก้าว", "ก้าว", true],
  energy: ["พลังงานจากการเคลื่อนไหว", "kcal", true],
  weight: ["น้ำหนัก", "กก."],
};
export function mergeHealth(old, next) {
  if (!old) return next;
  const [older, newer] = next.at >= old.at ? [old, next] : [next, old];
  const join = (a = [], b, key) =>
    [...new Map([...a, ...b].map((x) => [x[key], x])).values()].sort((x, y) =>
      x[key] < y[key] ? -1 : 1,
    );
  const metrics = { ...older.metrics };
  for (const [k, m] of Object.entries(newer.metrics))
    metrics[k] = {
      ...m,
      days: join(metrics[k]?.days, m.days, "date").slice(-400),
    };
  return {
    at: newer.at,
    metrics,
    workouts: join(older.workouts, newer.workouts, "start").slice(-5000),
  };
}
export const recentDays = (days, n, today = dayKey()) =>
  days.filter((d) => d.date > shift(today, -n) && d.date <= today);
// The day of the export was still running, so its steps and energy are partial.
export function average(key, days, exportedAt) {
  const cut = dayKey(new Date(exportedAt));
  const full =
    key === "steps" || key === "energy"
      ? days.filter((d) => d.date !== cut)
      : days;
  return full.length
    ? {
        n: full.length,
        value:
          Math.round(
            (full.reduce((sum, d) => sum + d.value, 0) / full.length) * 10,
          ) / 10,
      }
    : null;
}
// Missing days stay empty and points are never joined.
export function healthPlot(days, n, bars, today = dayKey()) {
  const values = days.map((d) => d.value),
    high = Math.max(...values),
    low = bars ? 0 : Math.min(...values),
    step = 284 / n;
  return `<svg viewBox="0 0 300 91" aria-hidden="true"><path d="M5 8 H295 M5 45 H295 M5 83 H295" stroke="currentColor" stroke-opacity="0.2" stroke-dasharray="3 4"/>${days
    .map((d) => {
      const x = 8 + step * (n - 1 - offset(d.date, today)),
        y = high > low ? 83 - (75 * (d.value - low)) / (high - low) : bars ? 83 : 45;
      return bars
        ? `<rect x="${x + step * 0.15}" y="${y}" width="${step * 0.7}" height="${83 - y}" fill="var(--lime)"/>`
        : `<circle cx="${x + step / 2}" cy="${y}" r="3" fill="var(--lime)"/>`;
    })
    .join("")}</svg>`;
}
