// The database rules run in a real Postgres (PGlite), and the webhook is called the way the payment company calls it.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { handle, verify } from "../supabase/functions/lemonsqueezy-webhook/handler.js";
import { handle as removeAccount } from "../supabase/functions/delete-account/handler.js";
import { entitled } from "../src/plan.js";

const ann = "11111111-1111-4111-8111-111111111111", bob = "22222222-2222-4222-8222-222222222222", gone = "33333333-3333-4333-8333-333333333333";
const logs = ["workout_logs", "nutrition_logs", "body_metrics"];
let db;
before(async () => {
  db = new PGlite();
  // What Supabase sets up before any migration, including its generous default grants.
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    insert into auth.users values ('${ann}'), ('${bob}');`);
  for (const f of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
});
const as = (role, sub, sql, args) => db.transaction(async (tx) => {
  await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [sub || ""]);
  await tx.exec("set local role " + role);
  return tx.query(sql, args);
});
const denied = (p) => assert.rejects(p, /permission denied|row-level security/);
const save = async (row) => (await as("service_role", "", "select public.apply_subscription($1,$2,$3,$4,$5,$6,$7,$8) as ok", Object.values(row))).rows[0].ok;
const pro = async (who) => (await as("authenticated", who, "select public.is_pro() as ok")).rows[0].ok;

test("every table in public has row level security on", async () => {
  const { rows } = await db.query("select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'");
  assert.deepEqual(rows.map((r) => r.relname).sort(), ["body_metrics", "nutrition_logs", "profiles", "subscriptions", "workout_logs"]);
  assert.ok(rows.every((r) => r.relrowsecurity));
});
test("nobody but the server writes a subscription, and each person sees only their own", async () => {
  const row = "('x','1','" + ann + "','lifetime','paid',now())", into = "insert into public.subscriptions (provider,provider_id,user_id,plan,status,event_at) values " + row;
  for (const role of ["anon", "authenticated"]) {
    await denied(as(role, ann, into));
    await denied(as(role, ann, "select public.apply_subscription('x','1',$1,'lifetime','paid',null,null,now())", [ann]));
    await denied(as(role, ann, "update public.subscriptions set status='paid'"));
    await denied(as(role, ann, "delete from public.subscriptions"));
  }
  await denied(as("anon", "", "select * from public.subscriptions"));
  assert.ok(await save({ a: "test", b: "1", c: bob, d: "lifetime", e: "paid", f: null, g: null, h: "2027-01-01T00:00:00Z" }));
  assert.equal((await as("authenticated", ann, "select * from public.subscriptions")).rows.length, 0);
  assert.equal((await as("authenticated", bob, "select * from public.subscriptions")).rows.length, 1);
  assert.deepEqual([await pro(ann), await pro(bob)], [false, true]);
});
test("logs: own rows only, writing needs Pro, reading and deleting never does", async () => {
  for (const t of logs) {
    const add = (who, owner, id) => as("authenticated", who, `insert into public.${t} (user_id,id,data) values ($1,$2,'{"a":1}')`, [owner, id]);
    await add(bob, bob, "s:1");
    await denied(add(bob, ann, "s:2")); // Writing into another account.
    await denied(add(ann, ann, "s:1")); // No Pro.
    await denied(as("anon", "", `select * from public.${t}`));
    assert.equal((await as("authenticated", ann, `select * from public.${t}`)).rows.length, 0);
    assert.equal((await as("authenticated", ann, `update public.${t} set deleted=true`)).affectedRows, 0);
    assert.equal((await as("authenticated", ann, `delete from public.${t}`)).affectedRows, 0);
    await denied(as("authenticated", bob, `update public.${t} set user_id=$1`, [ann])); // Giving a row away.
    await assert.rejects(add(bob, bob, "../x"), /check constraint/);
    await assert.rejects(as("authenticated", bob, `insert into public.${t} (id,data) values ('s:9',$1)`, [JSON.stringify({ a: Array.from({ length: 9000 }, (_, i) => i * 7919) })]), /check constraint/);
    // The time of a change is the server's, not the device's.
    await as("authenticated", bob, `update public.${t} set updated_at='2001-01-01'`);
    assert.ok((await as("authenticated", bob, `select updated_at from public.${t}`)).rows[0].updated_at > new Date(Date.now() - 60000));
  }
  await denied(as("authenticated", ann, "insert into public.profiles (data) values ('{}')"));
  await as("authenticated", bob, "insert into public.profiles (data) values ('{\"kg\":80}')");
  assert.equal((await as("authenticated", ann, "select * from public.profiles")).rows.length, 0);
  // Pro ends: the log can still be read and removed.
  await save({ a: "test", b: "1", c: bob, d: "lifetime", e: "refunded", f: null, g: null, h: "2027-01-02T00:00:00Z" });
  assert.equal(await pro(bob), false);
  assert.equal((await as("authenticated", bob, "select * from public.workout_logs")).rows.length, 1);
  await denied(as("authenticated", bob, "insert into public.workout_logs (id,data) values ('s:5','{}')"));
  assert.equal((await as("authenticated", bob, "delete from public.workout_logs")).affectedRows, 1);
});

const env = { LEMONSQUEEZY_WEBHOOK_SECRET: "test-only-secret", LEMONSQUEEZY_STORE_ID: "7", LEMONSQUEEZY_VARIANT_MONTHLY: "1", LEMONSQUEEZY_VARIANT_YEARLY: "2", LEMONSQUEEZY_VARIANT_LIFETIME: "3" };
const event = (name, attributes, { id = "50", user = ann } = {}) => ({ meta: { event_name: name, custom_data: { user_id: user } }, data: { id, attributes: { store_id: 7, variant_id: 1, status: "active", updated_at: "2027-01-03T00:00:00Z", renews_at: "2027-02-03T00:00:00Z", ends_at: null, test_mode: false, ...attributes } } });
const send = async (e, { sign = env.LEMONSQUEEZY_WEBHOOK_SECRET, settings = env, store = save } = {}) => {
  const body = typeof e === "string" ? e : JSON.stringify(e);
  const r = await handle(new Request("https://x.test", { method: "POST", body, headers: sign ? { "X-Signature": createHmac("sha256", sign).update(body).digest("hex") } : {} }), settings, store);
  return [r.status, await r.text()];
};
test("the webhook refuses anything not signed with the secret", async () => {
  const never = () => assert.fail("saved an unsigned event"), e = event("subscription_created");
  assert.equal((await send(e, { sign: "", store: never }))[0], 401);
  assert.equal((await send(e, { sign: "guess", store: never }))[0], 401);
  assert.equal((await send(e, { settings: { ...env, LEMONSQUEEZY_WEBHOOK_SECRET: "" }, sign: "", store: never }))[0], 401);
  const body = new TextEncoder().encode("{}"), good = createHmac("sha256", "s").update("{}").digest("hex");
  assert.equal(await verify("s", body, good), true);
  for (const bad of [good.slice(2), good.replace(/^./, (c) => (c === "0" ? "1" : "0")), "zz" + good.slice(2), null]) assert.equal(await verify("s", body, bad), false);
  assert.equal(await verify("s", new TextEncoder().encode("{} "), good), false);
  assert.equal((await handle(new Request("https://x.test"), env, never)).status, 405);
  assert.equal((await send("not json"))[0], 400);
});
test("a subscription from first payment to the end, with late and repeated events", async () => {
  assert.deepEqual(await send(event("subscription_created")), [200, "saved"]); assert.ok(await pro(ann));
  assert.deepEqual(await send(event("subscription_updated", { status: "past_due", updated_at: "2027-02-03T00:00:00Z" })), [200, "saved"]); assert.ok(await pro(ann));
  // Cancelled keeps Pro until the paid period ends. An older event arriving late changes nothing.
  const later = new Date(Date.now() + 864e5).toISOString();
  await send(event("subscription_cancelled", { status: "cancelled", ends_at: later, updated_at: "2027-02-10T00:00:00Z" })); assert.ok(await pro(ann));
  assert.deepEqual(await send(event("subscription_updated", { updated_at: "2027-02-09T00:00:00Z" })), [200, "already up to date"]);
  assert.equal((await as("authenticated", ann, "select status from public.subscriptions")).rows[0].status, "cancelled");
  await send(event("subscription_expired", { status: "expired", ends_at: "2026-12-31T00:00:00Z", updated_at: "2027-03-10T00:00:00Z" })); assert.ok(!(await pro(ann)));
  // Nobody can take over a purchase by naming another account.
  await send(event("subscription_updated", { updated_at: "2027-04-01T00:00:00Z" }, { user: bob })); assert.ok(!(await pro(bob)));
});
test("lifetime: an order unlocks, a refund locks, and a subscription's own order is ignored", async () => {
  const order = (name, more = {}, variant = 3) => event(name, { variant_id: undefined, first_order_item: { variant_id: variant }, status: "paid", ...more }, { id: "90", user: bob });
  assert.deepEqual(await send(order("order_created")), [200, "saved"]); assert.ok(await pro(bob));
  await send(order("order_refunded", { status: "refunded", updated_at: "2027-01-05T00:00:00Z" })); assert.ok(!(await pro(bob)));
  assert.deepEqual(await send(order("order_created", {}, 1)), [200, "covered by the subscription"]);
});
test("events that are not ours are set aside without a retry, and a database failure asks for one", async () => {
  const never = () => assert.fail("saved");
  for (const [e, why] of [[event("subscription_created", { test_mode: true }), "test purchase"], [event("subscription_created", { store_id: 8 }), "another store"], [event("subscription_created", { variant_id: 99 }), "another product"], [event("affiliate_activated"), "event not used"], [event("subscription_created", {}, { user: "1 or 1=1" }), "no account"]])
    assert.deepEqual(await send(e, { store: never }), [200, why]);
  assert.deepEqual(await send(event("subscription_created", {}, { id: "70", user: gone })), [200, "already up to date"]);
  assert.equal((await send(event("subscription_created"), { store: () => Promise.reject(Error("down")) }))[0], 500);
});
test("the app and the database agree on who has Pro", async () => {
  const soon = new Date(Date.now() + 1e7).toISOString(), past = new Date(Date.now() - 1e7).toISOString();
  let n = 0;
  for (const plan of ["monthly", "yearly", "lifetime"]) for (const status of ["active", "on_trial", "past_due", "paused", "unpaid", "cancelled", "expired", "paid", "refunded", "pending"]) for (const ends_at of [null, soon, past]) {
    await db.query("delete from public.subscriptions"); await save({ a: "t", b: String(n++), c: ann, d: plan, e: status, f: null, g: ends_at, h: "2027-01-01T00:00:00Z" });
    assert.equal(entitled([{ plan, status, ends_at }]), await pro(ann), [plan, status, ends_at].join());
  }
});
test("deleting an account: only with a valid token, only your own, and every row goes", async () => {
  await db.query("delete from public.subscriptions"); await save({ a: "t", b: "z", c: bob, d: "lifetime", e: "paid", f: null, g: null, h: "2027-01-01T00:00:00Z" });
  for (const t of logs) await as("authenticated", bob, `insert into public.${t} (id,data) values ('s:77','{}')`);
  const parts = { allowed: "https://athletelab.dev", whoIs: async (t) => (t === "bobs" ? bob : null), remove: async (id) => (await db.query("delete from auth.users where id=$1", [id])).affectedRows === 1 };
  const call = (headers, method = "POST") => removeAccount(new Request("https://x.test", { method, headers, body: method === "POST" ? JSON.stringify({ id: ann }) : undefined }), parts);
  assert.equal((await call({})).status, 401); assert.equal((await call({ Authorization: "Bearer wrong" })).status, 401);
  assert.equal((await call({ Authorization: "Bearer bobs", Origin: "https://evil.test" })).status, 403);
  assert.equal((await call({ Authorization: "Bearer bobs", Origin: "https://athletelab.dev" })).status, 200);
  assert.deepEqual((await db.query("select id from auth.users")).rows, [{ id: ann }]);
  for (const t of [...logs, "profiles", "subscriptions"]) assert.equal((await db.query(`select * from public.${t} where user_id=$1`, [bob])).rows.length, 0, t);
});
