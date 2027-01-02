import { z } from "zod";
import { exercises, series, dose, goals, sports } from "./training.js";
import { food, extras } from "./food.js";
const obj = z.strictObject,
  num = (lo, hi) => z.number().min(lo).max(hi),
  int = (lo, hi) => num(lo, hi).int();
const ms = int(0, 864000000000000),
  date = z.iso.date().refine((s) => s >= "1900-01-01" && s <= "2200-12-31");
const timestamp = ms.refine(
  (x) => x >= Date.UTC(2000, 0) && x <= Date.now() + 60000,
);
const week = int(1, 12),
  move = z.enum(Object.keys(exercises)),
  work = z.enum([...Object.keys(series),'Q']);
const clock = { elapsed: ms, since: timestamp.nullable() };
const measure = obj({cycles:int(1,999),seconds:num(.1,86400000),minAngle:int(0,180),maxAngle:int(0,180)}).refine(x=>x.minAngle<x.maxAngle);
const set = obj({
  id: move,
  reps: int(1, 999),
  kg: num(0, 500),
  rir: int(0, 10).nullable(),
  checked: z.boolean().optional(),
  flag: z.literal(true).optional(),
  counted: z.boolean().optional(),
  at: timestamp.optional(),
  form: measure.optional(),
  bar: num(.01,100).optional(),
  index: int(0, 4),
});
const place = z.enum(["home", "gym"]).default("gym");
const gear = z
  .array(z.enum(["db", "bar", "pull"]))
  .max(3)
  .default(["db", "bar", "pull"]);
const session = {
  place,
  gear,
  start: timestamp,
  week,
  kind: work,
  easy: z.boolean(),
  starter: z.literal(true).optional(),
  list: z.array(move).min(1).max(5),
  sets: z.array(set).max(15),
};
function validSession(s) {
  if(s.list.length!==(s.kind==="Q"?1:5)||("index" in s&&s.index>=s.list.length))return false;
  const limit = dose(s.week, s.easy, s.starter).sets;
  const counts = [0, 0, 0, 0, 0];
  let previous = -1;
  for (const set of s.sets) {
    if (
      set.id !== s.list[set.index] ||
      (set.bar!=null && set.kg<set.bar) ||
      (set.at!=null && (set.at<s.start || (s.end!=null && set.at>s.end))) ||
      set.index < previous ||
      ++counts[set.index] > limit
    )
      return false;
    previous = set.index;
  }
  if ("end" in s) return s.sets.length > 0;
  if (
    previous > s.index ||
    (s.part === "warm" && (s.index !== 0 || s.sets.length))
  )
    return false;
  if (s.restEnd !== null && (s.part !== "sets" || !counts[s.index]))
    return false;
  if (s.part === "sets" && s.restEnd === null && counts[s.index] >= limit)
    return false;
  return true;
}
const active = obj({
  ...clock,
  ...session,
  part: z.enum(["warm", "sets", "cool"]),
  index: int(0, 4),
  phaseAt: ms,
  restEnd: ms.nullable(),
  warnedAt: ms.nullable().optional(),
  measurement: measure.optional(),
  formOK:z.boolean().optional(), // From before sets were logged in one tap.
  flag:z.boolean().optional(),
  draft: z.array(z.string().regex(/^\d{0,4}(?:\.\d{0,2})?$/)).length(3),
}).refine(validSession);
const check = obj({
  date,
  effort: int(1, 10),
  talk: z.enum(["easy", "medium", "hard"]),
  kg: num(20, 400).nullable(),
  energy: z.enum(["ok", "low"]),
  hunger: z.enum(["ok", "full", "hungry"]),
});
const cardio = {
  place,
  week: week.optional(),
  start: timestamp,
  kind: z.enum(["C", "W", "N", "Y", "M"]),
};
const bpm = int(20, 260);
export const hr = obj({
  at: timestamp,
  bpm,
  source: z.enum(["manual", "imported"]),
});
const origin = z.string().min(1).max(200);
const rising = (key) => (xs) => xs.every((x, i) => !i || x[key] > xs[i - 1][key]);
const daily = (lo, hi) =>
  obj({
    source: origin,
    at: timestamp,
    days: z
      .array(obj({ date, value: num(lo, hi) }))
      .min(1)
      .max(400)
      .refine(rising("date")),
  }).optional();
const health = {
  at: timestamp,
  metrics: obj({
    rhr: daily(20, 260),
    hrv: daily(0, 1000),
    resp: daily(1, 100),
    steps: daily(0, 300000),
    energy: daily(0, 30000),
    sleep: daily(0, 24),
    weight: daily(20, 400),
  }),
  workouts: z
    .array(
      obj({
        start: timestamp,
        end: timestamp,
        kind: z.string().min(1).max(80),
        kcal: num(0, 30000).optional(),
        source: origin,
      }).refine((x) => x.end >= x.start),
    )
    .max(5000),
};
const meal = z.union([
  obj({ key: z.string().regex(/^[0-9a-f-]{36}$/).optional(), date,boost:int(0,extras.length-1),portions:num(.25,2) }),
  obj({ key: z.string().regex(/^[0-9a-f-]{36}$/).optional(), date,labelKcal:int(1,5000),labelProtein:num(0,400)}).refine(x=>x.labelProtein*4<=x.labelKcal+5),
  obj({ key: z.string().regex(/^[0-9a-f-]{36}$/).optional(), date, id: int(0, food.length - 1), portions:num(.1,5).optional(),extraOil:num(0,10).optional(), extraRice:int(0,500).optional(), extraEgg:int(0,6).optional(),extraMilk:int(0,1000).optional() })]);
const logged = obj({ ...session, end: timestamp, elapsed: ms }).refine(validSession),
  walked = obj({ ...cardio, elapsed: ms, end: timestamp }),
  weighed = obj({date,kg:num(20,400)});
// What sync.js may put into a log that came from the account. A row this version does not understand is left alone.
export const rows = { s: logged, c: walked, m: meal, d: obj({ date }), w: weighed, k: check };
const person = obj({
    place,
    gear,
    anchor: date.refine((x) => new Date(x + "T12:00").getDay() === 1),
    split: z.boolean(),
    easy: z.boolean(),
    age: int(1, 120).nullable(),
    kg: num(20, 400).nullable(),
    onboard: z.boolean(),
    goal: z.enum(Object.keys(goals)).optional(),
    first: int(0, 6).optional(),
    cardio: z.enum(Object.keys(sports)).optional(),
    days: z.union([z.literal(3), z.literal(4)]).optional(),
    level: z.enum(["starter", "standard"]).optional(),
    height: num(100, 250).optional(),
    sex: z.enum(["f", "m"]).optional(),
    pack: z.enum(["global", "thai"]).optional(),
    barMass:num(.01,100).optional(),
    plateStep:num(.01,50).optional(),
    dumbStep:num(.01,50).optional(),
    bulk: z.boolean().optional(),
    planBase: int(1000,8000).optional(),
    surplus: z.union([z.literal(5),z.literal(10),z.literal(15)]).optional(),
    adult: z.boolean().optional(),
    unit: z.enum(["kg","lb"]).optional(),
  });
export const personRow = person;
const schema = obj({
  version: z.literal("athlete-lab-1"),
  profile: person,
  voice: obj({
    name: z.string().max(300),
    rate: num(0.5, 1.5),
    muted: z.boolean(),
    awake: z.boolean().optional(),
    repTone: z.boolean().optional(),
  }),
  active: active.nullable(),
  log: z.array(logged).max(10000),
  timer: obj({ ...cardio, ...clock }).nullable(),
  cardio: z.array(walked).max(10000),
  pulse: z
    .array(hr)
    .max(100000)
    .refine((xs) => xs.every((x, i) => !i || x.at > xs[i - 1].at)),
  health: obj(health).optional(),
  checks: z.array(check).max(10000),
  weights:z.array(weighed).max(10000).optional(),
  completeDays:z.array(date).max(10000).optional(),
  meals: z.array(meal).max(50000),
  sync: obj({ user: z.uuid(), since: z.string().max(40), seen: z.record(z.string().max(48), z.string().max(24)) }).optional(),
  photos: z
    .array(
      obj({
        date,
        data: z
          .string()
          .max(1800000)
          .regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/),
      }),
    )
    .max(12),
}).refine((d) => !(d.timer && d.active));
export const dayKey = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function shift(key, n) {
  let d = new Date(key + "T12:00");
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export const offset = (a, b) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export function fresh() {
  const today = dayKey(),
    weekday = new Date().getDay();
  return {
    version: "athlete-lab-1",
    profile: {
      place: "gym",
      gear: ["db", "bar", "pull"],
      anchor: shift(today, -((weekday + 6) % 7)),
      age: null,
      kg: null,
      split: false,
      easy: false,
      onboard: false,
      cardio: "walk",
      bulk: false,
    },
    voice: { name: "studio-us", rate: 1, muted: true },
    active: null,
    log: [],
    timer: null,
    cardio: [],
    checks: [],
    pulse: [],
    meals: [],
    photos: [],
  };
}
export function parseHR(text) {
  const [head, ...rows] = text.trim().split(/\r?\n/);
  if (head !== "time,bpm" || !rows.length || rows.length > 5000)
    throw Error("csv");
  const times = z.iso.datetime({ offset: true });
  const samples = rows.map((row) => {
    const [iso, val, ...extra] = row.split(",");
    if (extra.length || !times.safeParse(iso).success || !/^\d{2,3}$/.test(val))
      throw Error("row");
    return hr.parse({
      at: Date.parse(iso),
      bpm: Number(val),
      source: "imported",
    });
  });
  if (
    samples.some((s, i) => i && samples[i - 1].at >= s.at) ||
    samples.at(-1).at - samples[0].at > 21600000
  )
    throw Error("range");
  return samples;
}
// A health export as JSON. The file is read here and never uploaded.
const healthFile = obj({
  format: z.literal("athlete-lab-health-1"),
  ...health,
  pulse: z.array(obj({ at: timestamp, bpm })).max(5000).refine(rising("at")),
}).refine(
  (d) => Object.keys(d.metrics).length || d.workouts.length || d.pulse.length,
);
export const parseHealth = (text) => healthFile.parse(JSON.parse(text));
export const validate = (d) => schema.parse(d);
let db,
  revision = 0,
  unlocked = null,
  pending = Promise.resolve(),
  failed = false;
const database = "pete-athlete-lab-v1";
export async function open() {
  db = await new Promise((resolve, reject) => {
    const r = indexedDB.open(database, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("state");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  db.onversionchange = () => db.close();
  const record = await new Promise((resolve, reject) => {
    const r = db.transaction("state").objectStore("state").get("main");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  revision = record?.revision ?? 0;
  return record?.payload;
}
const encode = (buf) => {
  let out = "";
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 16384)
    out += String.fromCharCode(...b.subarray(i, i + 16384));
  return btoa(out);
};
const decode = (s) => {
  let b = atob(s),
    a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
const bytes = (s) => new TextEncoder().encode(s);
async function derive(password, salt) {
  const base = await crypto.subtle.importKey(
    "raw",
    bytes(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: decode(salt), iterations: 600000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}
export const locked = () => !!unlocked;
export async function protect(password) {
  unlocked = await derive(
    password,
    encode(crypto.getRandomValues(new Uint8Array(16))),
  );
}
export async function unpack(payload, password, remember = false) {
  if (!payload?.sealed) return validate(payload);
  const box = obj({
    sealed: z.literal(1),
    salt: z.string().length(24),
    iv: z.string().length(16),
    body: z.string().max(64000000),
  }).parse(payload);
  const creds = await derive(password, box.salt);
  const json = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(box.iv) },
    creds.key,
    decode(box.body),
  );
  const data = validate(JSON.parse(new TextDecoder().decode(json)));
  if (remember) unlocked = creds;
  return data;
}
export async function pack(data, creds = unlocked) {
  if (!creds) return data;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    creds.key,
    bytes(JSON.stringify(data)),
  );
  return { sealed: 1, salt: creds.salt, iv: encode(iv), body: encode(cipher) };
}
function write(payload) {
  return new Promise((resolve, reject) => {
    // A counter returning to 1 after reset could let an old tab overwrite
    // the new record. Each successful write instead gets a fresh identity.
    const next = payload ? crypto.randomUUID() : 0;
    const tx = db.transaction("state", "readwrite"),
      store = tx.objectStore("state");
    const request = store.get("main");
    request.onsuccess = () => {
      if ((request.result?.revision ?? 0) !== revision) {
        tx.abort();
        return;
      }
      if (payload) store.put({ revision: next, payload }, "main");
      else store.delete("main");
    };
    tx.oncomplete = () => {
      revision = next;
      resolve();
    };
    tx.onabort = () => reject(Error("storage"));
  });
}
export function save(state) {
  const snapshot = structuredClone(state),
    creds = unlocked;
  pending = pending
    .then(async () => {
      if (failed) throw Error("dirty");
      await write(await pack(validate(snapshot), creds));
    })
    .catch((err) => {
      failed = true;
      throw err;
    });
  return pending;
}
export async function reset() {
  await pending.catch(() => {});
  await write(null);
  unlocked = null;
}
