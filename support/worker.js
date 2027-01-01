// LINE sends each message here. Customer text is never stored or logged.
import { topics, menus, say, labels } from "./answers.js";
import { language, isCrisis, isDanger, wantsPerson, wantsBot, stopsReading, hide, decide } from "./rules.js";
import { ask } from "./jev.js";

const minute = 60000, hour = 60 * minute, day = 24 * hour;
const quiet = 12 * hour, perDay = 500, perHour = 20;
const bytes = (x) => new TextEncoder().encode(x);
const hmac = (secret, use) => crypto.subtle.importKey("raw", bytes(secret), { name: "HMAC", hash: "SHA-256" }, false, [use]);

export async function signed(body, signature, secret) {
  if (!secret || !signature) return false;
  try {
    return await crypto.subtle.verify("HMAC", await hmac(secret, "verify"), Uint8Array.from(atob(signature), (c) => c.charCodeAt(0)), bytes(body));
  } catch {
    return false;
  }
}
const alias = async (id, secret) =>
  [...new Uint8Array(await crypto.subtle.sign("HMAC", await hmac(secret, "sign"), bytes("person:" + id)))].map((x) => x.toString(16).padStart(2, "0")).join("");

// A LINE token lasts 15 minutes and is made from the channel secret, so no long-lived token is kept anywhere.
let token = { value: "", until: 0, id: "" };
async function lineToken(env) {
  if (token.id === env.LINE_CHANNEL && token.until > Date.now()) return token.value;
  const r = await fetch("https://api.line.me/oauth2/v3/token", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.LINE_CHANNEL, client_secret: env.LINE_SECRET }),
  });
  if (!r.ok) throw Error("LINE token HTTP " + r.status);
  const { access_token, expires_in } = await r.json();
  token = { value: access_token, until: Date.now() + (expires_in - 60) * 1000, id: env.LINE_CHANNEL };
  return access_token;
}
const line = (env, path, data) =>
  lineToken(env).then((key) => fetch("https://api.line.me/v2/bot/message/" + path, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })).then((r) => r.ok || (console.error("LINE", path, r.status), false), () => (console.error("LINE", path, "failed"), false));

const button = (label, data) => ({ type: "action", action: { type: "postback", label, data, displayText: label } });
const toPerson = (l) => button(labels.person[l], "person:" + l);
const toBot = (l) => button(labels.bot[l], "bot:" + l);
const menu = (l) => [...Object.entries(menus).map(([id, m]) => button(m.button[l], `menu:${l}:${id}`)), toPerson(l)];

const today = (now) => new Date(now).toISOString().slice(0, 10);
const count = (db, now, name) =>
  db.prepare("INSERT INTO counts (day, name, n) VALUES (?, ?, 1) ON CONFLICT (day, name) DO UPDATE SET n = n + 1 RETURNING n").bind(today(now), name).first("n");

async function load(db, id, now) {
  const row = await db.prepare("SELECT * FROM people WHERE id = ?").bind(id).first();
  return { lang: "th", person_until: 0, asked_at: 0, hour_from: 0, hour_n: 0, told_at: 0, alert_at: 0, agreed: 0, ...row, id, seen: now };
}
const save = (db, p) =>
  db
    .prepare("INSERT OR REPLACE INTO people (id, lang, person_until, asked_at, hour_from, hour_n, told_at, alert_at, agreed, seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(p.id, p.lang, p.person_until, p.asked_at, p.hour_from, p.hour_n, p.told_at, p.alert_at, p.agreed, p.seen)
    .run();

const why = { danger: "อาจมีเหตุฉุกเฉิน", crisis: "ลูกค้าอาจทำร้ายตัวเอง", asked: "ลูกค้าขอคุยกับคน", "needs-person": "เรื่องที่คนต้องตัดสิน", unclear: "บอตไม่แน่ใจ", media: "ลูกค้าส่งรูปหรือไฟล์", limit: "ถึงเพดานการใช้งาน", "jev-down": "Jev ใช้ไม่ได้", trouble: "ระบบมีปัญหา" };

export async function handle(event, env, now = Date.now(), judge = ask) {
  const { type, source, replyToken, webhookEventId } = event;
  if (source?.type !== "user" || !source.userId || !replyToken || event.mode === "standby") return;
  const db = env.DB;
  const text = type === "message" && event.message.type === "text" ? event.message.text : "";
  const [tap, tapLang, tapId] = type === "postback" ? event.postback.data.split(":") : [];
  const urgent = isCrisis(text) ? "crisis" : isDanger(text) ? "danger" : "";
  let p, l = tapLang === "en" ? "en" : language(text);
  const send = (words, buttons) => line(env, "reply", { replyToken, messages: [{ type: "text", text: words[l], ...(buttons && { quickReply: { items: buttons } }) }] });
  const tell = (reason) => env.OWNER_ID && line(env, "push", { to: env.OWNER_ID, messages: [{ type: "text", text: `Athlete Lab: ${why[reason]}\nเปิดแอป LINE Official Account เพื่อตอบ` }] });

  try {
    const fresh = await db.prepare("INSERT OR IGNORE INTO events (id, at) VALUES (?, ?)").bind(webhookEventId, now).run();
    if (!fresh.meta.changes) return;
    p = await load(db, await alias(source.userId, env.LINE_SECRET), now);
    if (!tap && type === "message") l = language(text, p.lang);
    p.lang = l;
  } catch {
    // Without the database we cannot remember anything, but safety advice and a way to a person still go out.
    console.error("DB failed");
    if (type !== "message" && type !== "postback") return;
    if (event.message?.type === "sticker") return;
    await send(say[urgent || "human"]);
    await tell(urgent || "trouble");
    return;
  }

  const waiting = p.person_until > now;
  const handOff = async (reason, words = say.human) => {
    p.person_until = now + quiet;
    p.asked_at = 0;
    // Advice and the owner's notice go out first: a failed save must not hold them back.
    await send(words, [toBot(l)]);
    // At most one notice an hour per person and kind, so nobody can use up the monthly quota.
    const kind = reason === "danger" || reason === "crisis" ? "alert_at" : "told_at";
    if (now - p[kind] > hour && (await tell(reason))) p[kind] = now;
    await save(db, p);
    await count(db, now, "person:" + reason);
  };
  const answer = async (id) => {
    p.asked_at = 0;
    const chat = id === "hello" || id === "thanks";
    await send(chat ? topics[id] : { [l]: topics[id][l] + "\n\n" + say.unhappy[l] }, id === "hello" ? menu(l) : [toPerson(l), button(labels.more[l], `menu:${l}:all`)]);
    await save(db, p);
    await count(db, now, "topic:" + id);
  };

  if (urgent) return handOff(urgent, say[urgent]);
  if (type === "follow") return send(say.welcome, menu(l));
  if (tap === "bot" || wantsBot(text)) {
    p.person_until = p.asked_at = 0;
    await send(say.back, menu(l));
    return save(db, p);
  }
  if (waiting) return save(db, p);
  if (tap === "person" || wantsPerson(text)) return handOff("asked");
  if (tap === "menu") {
    const list = Object.hasOwn(menus, tapId) ? menus[tapId].topics : [];
    if (list.length === 1) return answer(list[0]);
    return send(say.pick, list.length ? [...list.map((id) => button(topics[id].button[l], `topic:${l}:${id}`)), toPerson(l)] : menu(l));
  }
  if (tap === "topic" && Object.hasOwn(topics, tapId)) return answer(tapId);
  if (tap === "agree" || tap === "refuse" || stopsReading(text)) {
    p.agreed = tap === "agree" ? now : 0;
    await save(db, p);
    return send(p.agreed ? say.agreed : say.refused, p.agreed ? [toPerson(l)] : menu(l));
  }
  if (type !== "message" || event.message.type === "sticker") return;
  if (!text) return handOff("media");
  if (!p.agreed) {
    await send(say.consent, [button(labels.agree[l], "agree:" + l), button(labels.refuse[l], "refuse:" + l), toPerson(l)]);
    return save(db, p);
  }

  if (now - p.hour_from > hour) Object.assign(p, { hour_from: now, hour_n: 0 });
  if (++p.hour_n > perHour || (await count(db, now, "jev")) > perDay) return handOff("limit");
  const reading = await judge(hide(text), env.JEV_KEY).catch((e) => (console.error(e.name === "Error" ? e.message : e.name), null));
  const next = decide(reading, now - p.asked_at < 30 * minute);
  if (next.do === "answer") return answer(next.topic);
  if (next.do === "danger") return handOff("danger", say.danger);
  if (next.do === "person") return handOff(next.why);
  p.asked_at = now;
  await send(say.ask, menu(l));
  await save(db, p);
  await count(db, now, "ask");
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/line") return new Response("Not found", { status: 404 });
    const body = await request.text();
    if (!(await signed(body, request.headers.get("x-line-signature"), env.LINE_SECRET))) return new Response("Bad signature", { status: 401 });
    const { events = [] } = JSON.parse(body);
    // LINE wants a quick reply to the webhook, so the work continues after it.
    ctx.waitUntil((async () => {
      for (const event of events) await handle(event, env).catch((e) => console.error("Event failed", e.name));
    })());
    return new Response("OK");
  },
  async scheduled(_, env) {
    const old = Date.now() - 7 * day;
    await env.DB.batch([env.DB.prepare("DELETE FROM events WHERE at < ?").bind(old), env.DB.prepare("DELETE FROM people WHERE seen < ?").bind(old)]);
  },
};
