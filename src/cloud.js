// Sign-in and the account's database. A separate file that the app opens only when accounts are switched on in config.js.
import { GoTrueClient } from "@supabase/auth-js";
import { supabaseUrl, supabaseKey } from "./config.js";
import { attach, outbox, merge, agreed, tables, tableOf } from "./sync.js";

const auth = new GoTrueClient({ url: supabaseUrl + "/auth/v1", headers: { apikey: supabaseKey }, storageKey: "athlete-lab-account", flowType: "pkce", detectSessionInUrl: true, autoRefreshToken: true, persistSession: true });
const back = () => location.origin + location.pathname;
/** Who is signed in, also without a connection. */
export async function user() {
  const { data } = await auth.getSession();
  const u = data.session?.user;
  return u ? { id: u.id, email: u.email } : null;
}
export const watch = (fn) => auth.onAuthStateChange((event) => void setTimeout(fn, 0, event));
const ok = ({ error }) => {
  if (error) throw error;
};
export const withGoogle = async () => ok(await auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } }));
export const sendLink = async (email) => ok(await auth.signInWithOtp({ email, options: { emailRedirectTo: back() } }));
// An app on the home screen cannot receive the link, which opens in the browser. The code from the same email works there.
export const useCode = async (email, token) => ok(await auth.verifyOtp({ email, token, type: "email" }));
export const signOut = async () => void (await auth.signOut({ scope: "local" }));

async function call(path, init = {}) {
  const { data } = await auth.getSession();
  if (!data.session) throw Error("signed out");
  const r = await fetch(supabaseUrl + path, { ...init, headers: { apikey: supabaseKey, Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json", ...init.headers } });
  if (!r.ok) throw Object.assign(Error("server " + r.status), { status: r.status });
  return r;
}
export const subscriptions = async () => (await call("/rest/v1/subscriptions?select=plan,status,renews_at,ends_at")).json();
export const deleteAccount = async () => {
  await call("/functions/v1/delete-account", { method: "POST" });
  await signOut();
};

const page = 1000;
async function pull(since) {
  const found = [];
  let newest = since;
  for (const table of Object.keys(tables)) {
    const own = table === "profiles", cols = own ? "data,updated_at" : "id,data,deleted,updated_at";
    for (let from = 0; ; from += page) {
      const q = `select=${cols}&order=updated_at${own ? "" : ",id"}&limit=${page}&offset=${from}` + (since ? "&updated_at=gt." + encodeURIComponent(since) : "");
      const got = await (await call(`/rest/v1/${table}?${q}`)).json();
      for (const row of got) {
        found.push(own ? { id: "p:me", data: row.data, deleted: false } : row);
        if (!newest || Date.parse(row.updated_at) > Date.parse(newest)) newest = row.updated_at;
      }
      if (got.length < page) break;
    }
  }
  // Look back two minutes next time: a change saved while this was reading could carry an earlier time. Seeing a row twice is harmless.
  return { found, since: newest && new Date(Date.parse(newest) - 120000).toISOString() };
}
async function push(rows) {
  for (const table of Object.keys(tables)) {
    const mine = rows.filter((r) => tableOf(r.id) === table);
    for (let i = 0; i < mine.length; i += 200) {
      const part = mine.slice(i, i + 200);
      await call("/rest/v1/" + table, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(table === "profiles" ? part.map(({ data }) => ({ data })) : part) });
    }
  }
}
/** One round: take in what changed elsewhere, then send what changed here. `db()` is read again after every wait. */
export async function syncNow(db, id, keep) {
  if (db().sync?.user !== id) attach(db(), id);
  const { found, since } = await pull(db().sync.since);
  const changed = merge(db(), found);
  db().sync.since = since;
  await keep();
  const waiting = outbox(db());
  if (waiting.length) {
    await push(waiting);
    agreed(db(), waiting);
    await keep();
  }
  return changed;
}
