// Keeps a log and the account's copy the same. Works on plain data, so the tests run it without a network.
// `sync.seen` holds a fingerprint of every row as it was when both sides last agreed. Whatever differs from it
// is the outbox: new, changed or removed here and not yet sent. It is saved with the log, so it survives being offline.
import { rows as shapes, personRow } from "./store.js";
export const tables = { profiles: ["p"], workout_logs: ["s", "c"], nutrition_logs: ["m", "d"], body_metrics: ["w", "k"] };
export const tableOf = (id) => Object.keys(tables).find((t) => tables[t].includes(id[0]));
// The database returns keys in its own order.
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
export function print(value) {
  const s = JSON.stringify(sorted(value));
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ s.charCodeAt(i), 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(36) + "-" + (a >>> 0).toString(36);
}
/** Every row that belongs in the account. Photos, camera data, imported heart rate and a workout in progress never do. */
export function collect(db) {
  // Two equal meals on one day are two meals, so each needs a name of its own.
  for (const m of db.meals) m.key ??= crypto.randomUUID();
  const out = new Map([["p:me", db.profile]]);
  for (const x of db.log) out.set("s:" + x.start, x);
  for (const x of db.cardio) out.set("c:" + x.start, x);
  for (const x of db.meals) out.set("m:" + x.key, x);
  for (const date of db.completeDays || []) out.set("d:" + date, { date });
  for (const x of db.weights || []) out.set("w:" + x.date, x);
  for (const x of db.checks) out.set("k:" + x.date, x);
  return out;
}
export function outbox(db) {
  const all = collect(db), seen = db.sync?.seen || {}, send = [];
  for (const [id, data] of all) if (seen[id] !== print(data)) send.push({ id, data: structuredClone(data), deleted: false });
  for (const id in seen) if (!all.has(id)) send.push({ id, data: {}, deleted: true });
  return send;
}
/** Ties the log to an account. What is already here stays and will be added to what the account holds. */
export const attach = (db, user) => (db.sync = { user, since: "", seen: {} });
/** Takes in rows from the account. Returns how many changed something here. */
export function merge(db, incoming) {
  const all = collect(db), { seen } = db.sync;
  let changed = 0;
  for (const { id, data, deleted } of incoming) {
    if (id === "p:me") {
      // First time on this device: the account's answers win, and answers only this device has are kept.
      const mixed = seen[id] ? data : { ...db.profile, ...data };
      if ((seen[id] && print(db.profile) !== seen[id]) || !personRow.safeParse(mixed).success) continue;
      if (print(mixed) !== print(db.profile)) changed++;
      db.profile = mixed;
      seen[id] = print(data);
      continue;
    }
    const here = all.get(id);
    // Changed here since the two last agreed, and not sent yet: this device's version goes up instead.
    if (here ? seen[id] !== print(here) && print(here) !== print(data) : id in seen) {
      if (!(deleted && !here)) continue;
    }
    if (deleted) {
      if (here) changed++;
      all.delete(id);
      delete seen[id];
    } else {
      if (!shapes[id[0]]?.safeParse(data).success) continue;
      if (!here) changed++;
      else if (print(here) !== print(data)) changed++;
      all.set(id, data);
      seen[id] = print(data);
    }
  }
  if (changed) {
    const of = (kind, by) => [...all].filter(([id]) => id[0] === kind).map(([, v]) => v).sort((a, b) => (a[by] < b[by] ? -1 : a[by] > b[by] ? 1 : 0));
    db.log = of("s", "start");
    db.cardio = of("c", "start");
    db.meals = of("m", "date");
    db.completeDays = of("d", "date").map((x) => x.date);
    db.weights = of("w", "date");
    db.checks = of("k", "date");
  }
  return changed;
}
/** The account now holds these rows. Anything edited here while they were on their way stays in the outbox. */
export function agreed(db, sent) {
  for (const { id, data, deleted } of sent) if (deleted) delete db.sync.seen[id]; else db.sync.seen[id] = print(data);
}
