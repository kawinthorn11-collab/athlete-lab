// The account on this device: who is signed in, whether they have Pro, and when the log was last sent.
// Without an address in config.js nothing here runs, everything is free and no request is made.
import { hasCloud, checkout } from "./config.js";
import { selling, stillPro, freeCamera, freeScans } from "./plan.js";
import { outbox } from "./sync.js";
import { dayKey, shift } from "./store.js";
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const keep = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing: it is asked again next time.
  }
};
const whoKey = "athlete-lab-who", proKey = "athlete-lab-pro", usedKey = "athlete-lab-used";
let app, cloud, running = null, timer, again = false;
// Kept so a phone without signal still knows its owner. It opens nothing on the server.
export let who = hasCloud ? read(whoKey) : null;
export let state = "";
export const isPro = () => !selling || (!!who && read(proKey)?.user === who.id && stillPro(read(proKey)));
const monday = () => shift(dayKey(), -((new Date().getDay() + 6) % 7));
const used = () => {
  const u = read(usedKey) || {};
  return { camera: u.camera || 0, week: monday(), scans: u.week === monday() ? u.scans || 0 : 0 };
};
export const left = (kind) => (isPro() ? Infinity : Math.max(0, kind === "camera" ? freeCamera - used().camera : freeScans - used().scans));
export function spend(kind) {
  if (isPro()) return;
  const u = used();
  u[kind]++;
  keep(usedKey, u);
}
export const buyUrl = (plan) => {
  const url = new URL(checkout[plan]);
  url.searchParams.set("checkout[custom][user_id]", who.id); // The account's random id. No name or email goes in the address.
  return url.href;
};
export const waiting = () => (app?.db()?.sync?.user === who?.id ? outbox(app.db()).length : null);
/** The log on this device already belongs to another account. */
export const stranger = () => !!who && !!app?.db()?.sync && app.db().sync.user !== who.id;
const open = async () => (cloud ??= await import("./cloud.js"));
function set(next) {
  state = next;
  app.changed();
}
async function identify() {
  const found = await cloud.user();
  if (!found) return;
  if (read(proKey)?.user !== found.id) keep(proKey, null);
  keep(whoKey, found);
  who = found;
}
export async function check() {
  if (!who || !navigator.onLine) return;
  const rows = await (await open()).subscriptions();
  keep(proKey, { user: who.id, rows, at: Date.now() });
}
/** Sends and fetches. Safe to call at any time: without a connection or Pro the changes simply wait. */
export function sync() {
  clearTimeout(timer);
  if (running) {
    again = true;
    return running;
  }
  return (running = round().finally(() => {
    running = null;
    if (again) {
      again = false;
      queue();
    }
  }));
}
async function round() {
  if (!hasCloud || !who || !app.db() || stranger()) return;
  if (!navigator.onLine) return set("offline");
  try {
    set("busy");
    await open();
    await check();
    if (!isPro()) return set("free");
    const changed = await cloud.syncNow(app.db, who.id, app.keep);
    set("done");
    if (changed) app.render();
  } catch (e) {
    // A refused write means the server does not see Pro. Everything stays in the log and is sent once it can be.
    set(e.status === 403 ? "free" : navigator.onLine ? "failed" : "offline");
  }
}
export function queue(wait = 4000) {
  if (!hasCloud || !who) return;
  clearTimeout(timer);
  timer = setTimeout(sync, wait);
}
export async function start(hooks) {
  app = hooks;
  if (!hasCloud) return;
  window.addEventListener("online", () => queue(1000));
  window.addEventListener("offline", () => who && set("offline"));
  // Coming back from the payment page is the usual moment for news.
  document.addEventListener("visibilitychange", () => !document.hidden && queue(1000));
  const returning = /[?&#](code|error)=/.test(location.href);
  if (!who && !returning) return;
  if (!navigator.onLine) return set("offline");
  try {
    await listen();
    if (returning) history.replaceState(null, "", location.pathname);
    await identify();
    if (returning && !who) throw Error("sign-in");
    if (returning) app.signedIn();
  } catch {
    if (returning) return app.signInFailed();
  }
  await sync();
}
async function listen() {
  if (cloud) return;
  await open();
  cloud.watch(async (event) => {
    if (event === "SIGNED_OUT") return leave();
    if (event === "SIGNED_IN" && !who) {
      await identify();
      app.signedIn();
      await sync();
    }
  });
}
function leave() {
  keep(whoKey, null);
  keep(proKey, null);
  who = null;
  set("");
}
export async function google() {
  await listen();
  await cloud.withGoogle();
}
export async function link(email) {
  await listen();
  await cloud.sendLink(email);
}
export async function code(email, token) {
  await cloud.useCode(email, token);
  await identify();
}
export async function signOut() {
  await open();
  await cloud.signOut().catch(() => {});
  leave();
}
export async function remove() {
  await open();
  await cloud.deleteAccount();
  leave();
}
