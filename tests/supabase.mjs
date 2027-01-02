// A stand-in for a Supabase project, for tests/cloud.py. The tables and rules are the real migrations in a real Postgres,
// and the two functions are the real handlers. Only sign-in and the small part of the REST language the app uses are imitated.
import { createServer } from "node:http";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { handle as webhook } from "../supabase/functions/lemonsqueezy-webhook/handler.js";
import { handle as removeAccount } from "../supabase/functions/delete-account/handler.js";
const [port, site] = [Number(process.argv[2]), process.argv[3]];
const db = new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create table auth.users (id uuid primary key, email text unique);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
for (const f of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
const as = (role, sub, sql, args) => db.transaction(async (tx) => {
  await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [sub || ""]);
  await tx.exec("set local role " + role);
  return tx.query(sql, args);
});
const secret = "test-only-secret", tokens = new Map(), codes = new Map();
const env = { LEMONSQUEEZY_WEBHOOK_SECRET: secret, LEMONSQUEEZY_STORE_ID: "7", LEMONSQUEEZY_VARIANT_MONTHLY: "1", LEMONSQUEEZY_VARIANT_YEARLY: "2", LEMONSQUEEZY_VARIANT_LIFETIME: "3" };
const person = async (email) => {
  await db.query("insert into auth.users values ($1,$2) on conflict do nothing", [randomUUID(), email]);
  return (await db.query("select id, email from auth.users where email=$1", [email])).rows[0];
};
const session = (user) => {
  const access_token = randomUUID();
  tokens.set(access_token, user);
  return { access_token, refresh_token: randomUUID(), token_type: "bearer", expires_in: 3600, user };
};
const save = async (row) => (await as("service_role", "", "select public.apply_subscription($1,$2,$3,$4,$5,$6,$7,$8) as ok", Object.values(row))).rows[0].ok;
async function rest(req, url, user, body) {
  const table = url.pathname.split("/").pop(), role = user ? "authenticated" : "anon";
  if (!/^[a-z_]+$/.test(table)) return [404, {}];
  try {
    if (req.method === "GET") {
      const q = url.searchParams, since = q.get("updated_at"), order = q.get("order");
      const r = await as(role, user?.id, `select ${q.get("select")} from public.${table} ${since ? "where updated_at > $1" : ""} ${order ? "order by " + order : ""} limit ${Number(q.get("limit") || 1000)} offset ${Number(q.get("offset") || 0)}`, since ? [since.replace(/^gt\./, "")] : []);
      return [200, r.rows];
    }
    const rows = [].concat(JSON.parse(body)), cols = Object.keys(rows[0]), key = { profiles: "user_id", subscriptions: "provider,provider_id" }[table] || "user_id,id";
    await as(role, user?.id, `insert into public.${table} (${cols}) select ${cols} from jsonb_populate_recordset(null::public.${table}, $1) on conflict (${key}) do update set ${cols.map((c) => c + "=excluded." + c)}`, [JSON.stringify(rows)]);
    return [201, null];
  } catch (e) {
    return [/permission denied|row-level/.test(e.message) ? 403 : 400, { message: e.message }];
  }
}
createServer(async (req, res) => {
  let body = "";
  for await (const part of req) body += part;
  const url = new URL(req.url, "http://127.0.0.1:" + port), cors = { "Access-Control-Allow-Origin": site, "Access-Control-Allow-Headers": "*, authorization", "Access-Control-Allow-Methods": "*", "Access-Control-Expose-Headers": "*" };
  const send = (status, data) => res.writeHead(status, { ...cors, "Content-Type": "application/json" }).end(data === null ? "" : JSON.stringify(data));
  const user = tokens.get(req.headers.authorization?.slice(7));
  const at = url.pathname;
  if (req.method === "OPTIONS") return send(200, null);
  if (at === "/auth/v1/otp") { await person(JSON.parse(body).email); return send(200, {}); }
  if (at === "/auth/v1/verify") { const b = JSON.parse(body); return b.token === "123456" ? send(200, session(await person(b.email))) : send(403, { code: 403, error_code: "otp_expired", msg: "expired" }); }
  if (at === "/auth/v1/authorize") {
    const code = randomUUID(); codes.set(code, await person("ann@example.com"));
    return res.writeHead(302, { Location: url.searchParams.get("redirect_to") + "?code=" + code }).end();
  }
  if (at === "/auth/v1/token") { const u = codes.get(JSON.parse(body).auth_code); return u ? send(200, session(u)) : send(400, { error: "invalid_grant" }); }
  if (at === "/auth/v1/user") return user ? send(200, user) : send(401, {});
  if (at === "/auth/v1/logout") return send(204, null);
  if (at.startsWith("/rest/v1/")) return send(...(await rest(req, url, user, body)));
  if (at === "/functions/v1/delete-account") {
    const r = await removeAccount(new Request(url, { method: req.method, headers: req.headers }), { allowed: site, whoIs: async (t) => tokens.get(t)?.id, remove: async (id) => (await db.query("delete from auth.users where id=$1", [id])).affectedRows === 1 });
    return res.writeHead(r.status, cors).end(await r.text());
  }
  // For the test itself: a purchase, sent through the real webhook with a real signature, and a look at the tables.
  if (at === "/test/buy") {
    const { id, status, when } = JSON.parse(body), event = JSON.stringify({ meta: { event_name: "subscription_updated", custom_data: { user_id: id } }, data: { id: "1", attributes: { store_id: 7, variant_id: 2, status, updated_at: when, test_mode: false } } });
    const r = await webhook(new Request(url, { method: "POST", body: event, headers: { "X-Signature": createHmac("sha256", secret).update(event).digest("hex") } }), env, save);
    return send(r.status, await r.text());
  }
  if (at === "/test/rows") return send(200, (await db.query(`select 'workout' as t, u.email, l.id, l.data, l.deleted from public.workout_logs l join auth.users u on u.id=user_id union all select 'body', u.email, l.id, l.data, l.deleted from public.body_metrics l join auth.users u on u.id=user_id union all select 'profile', u.email, '', l.data, false from public.profiles l join auth.users u on u.id=user_id`)).rows);
  send(404, {});
}).listen(port, "127.0.0.1", () => console.log("ready"));
