import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker, { handle, signed } from "../support/worker.js";
import { topics, menus, say, labels } from "../support/answers.js";
import { isDanger, isCrisis, wantsPerson, hide, decide, language, wantsBot } from "../support/rules.js";
import { ask, read, questions } from "../support/jev.js";

// The same calls D1 offers, over a real in-memory SQLite.
function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("support/schema.sql", "utf8"));
  const prepare = (sql) => {
    const make = (args) => ({
      bind: (...a) => make(a),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
      first: async (col) => { const row = db.prepare(sql).get(...args); return col ? row?.[col] : (row ?? null); },
    });
    return make([]);
  };
  return { prepare, batch: (all) => Promise.all(all.map((x) => x.run())), raw: db };
}
const sure = (over) => async () => ({ topic: "backup", sure: 0.95, fits: 0.95, danger: 0.01, person: 0.02, ...over });
// Most tests start with someone who already agreed.
const agree = (env, now = 1e12) => handle(tap("agree:th"), env, now - 1, never);
const never = async () => assert.fail("Jev must not be called");
const full = (id, l) => topics[id][l] + "\n\n" + say.unhappy[l];
let n = 0;
const event = (over) => ({ type: "message", mode: "active", replyToken: "r" + ++n, webhookEventId: "e" + n, source: { type: "user", userId: "Ucustomer" }, ...over });
const text = (t) => event({ message: { type: "text", text: t } });
const tap = (data) => event({ type: "postback", postback: { data } });
function desk(t) {
  const sent = [];
  let up = true;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("/v3/token")) return { ok: true, json: async () => ({ access_token: "short", expires_in: 900 }) };
    assert.equal(init.headers.Authorization, "Bearer short");
    sent.push({ ...JSON.parse(init.body), path: url.split("/").at(-1) }); return { ok: up, status: up ? 200 : 500 }; });
  t.mock.method(console, "error", () => {});
  const env = { DB: d1(), LINE_SECRET: "s", LINE_CHANNEL: "1", JEV_KEY: "k", OWNER_ID: "Uowner" };
  return { env, sent, said: () => sent.filter((x) => x.path === "reply").map((x) => x.messages[0].text), told: () => sent.filter((x) => x.path === "push"), fail: () => (up = false) };
}

test("LINE signature: accepts LINE's own example and refuses a changed body", async () => {
  const body = '{"destination":"U8e742f61d673b39c7fff3cecb7536ef0","events":[]}', key = "8c570fa6dd201bb328f1c1eac23a96d8", sig = "GhRKmvmHys4Pi8DxkF4+EayaH0OqtJtaZxgTD9fMDLs=";
  assert.equal(await signed(body, sig, key), true);
  assert.equal(await signed(body + " ", sig, key), false);
  assert.equal(await signed(body, "not base64!", key), false);
  assert.equal(await signed(body, null, key), false);
  const post = (headers) => worker.fetch(new Request("https://x/line", { method: "POST", body, headers }), { LINE_SECRET: key }, { waitUntil() {} });
  assert.equal((await post({ "x-line-signature": sig })).status, 200);
  assert.equal((await post({})).status, 401);
});

test("answers fit LINE's limits and exist in both languages", () => {
  for (const x of [...Object.values(topics), ...Object.values(menus), ...Object.values(labels).map((button) => ({ button }))])
    for (const l of ["th", "en"]) assert.ok(!x.button || (x.button[l] && [...x.button[l]].length <= 20));
  for (const x of [...Object.values(topics), ...Object.values(say)]) assert.ok(x.th && x.en && x.th.length < 5000);
  for (const m of Object.values(menus)) for (const id of m.topics) assert.ok(topics[id]);
  assert.deepEqual(Object.keys(questions.topic.criteria), Object.keys(topics));
});

test("danger words are caught, ordinary words are not", () => {
  for (const x of ["เจ็บหน้าอกครับ", "เจบ หน้าอก ทำไงดี", "แน่นๆ ตรงหน้าอก", "หายใจไม่ค่อยออก", "เพื่อนหมดสติ", "รู้สึกจะเป็นลม", "My chest hurts", "I can’t breathe", "he passed out"]) assert.ok(isDanger(x), x);
  for (const x of ["ท่าเล่นหน้าอกมีอะไรบ้าง", "ปวดขาหลังเล่น", "หายใจตอนไหนเวลายก", "กล้องไม่นับ", "best chest exercise", "when do I breathe out"]) assert.ok(!isDanger(x), x);
  assert.ok(isCrisis("ไม่อยากมีชีวิตอยู่แล้ว") && isCrisis("I want to die") && !isCrisis("เหนื่อยแทบตาย"));
  assert.ok(wantsPerson("ขอคุยกับคนหน่อย") && wantsPerson("can I talk to a real person") && !wantsPerson("ใช้กับคนอายุ 60 ได้ไหม"));
});

test("contact details are hidden from Jev", () => {
  const out = hide("ผม a.b@mail.com โทร 081-234-5678 บัตร 1 2345 67890 12 3 ทำ 12 ครั้ง 40 กก.");
  assert.ok(!/mail.com|234|67890/.test(out) && out.includes("12 ครั้ง 40 กก."), out);
  assert.equal(language("กล้อง camera"), "th");
  assert.equal(language("hello"), "en");
  assert.equal(language("👍", "en"), "en");
});

test("decision table, from the top", () => {
  const r = { topic: "price", sure: 0.9, fits: 0.9, danger: 0, person: 0 };
  assert.equal(decide({ ...r, danger: 0.2, person: 1 }).do, "danger");
  assert.equal(decide({ ...r, person: 0.7 }).do, "person");
  assert.equal(decide(r).topic, "price");
  assert.equal(decide({ ...r, fits: 0.5 }, false).do, "ask");
  assert.equal(decide({ ...r, sure: 0.5 }, true).do, "person");
  assert.equal(decide(null).do, "person");
});

test("Jev reply is checked before use", async () => {
  const good = { answers: { topic: { choice: "price", probabilities: { price: 0.9 } }, fits: { noul: 0.9 }, danger: { noul: 0 }, person: { noul: 0 } } };
  assert.equal(read(good).sure, 0.9);
  assert.throws(() => read({ answers: { ...good.answers, topic: { choice: "constructor", probabilities: { constructor: 1 } } } }));
  assert.throws(() => read({ answers: { ...good.answers, danger: {} } }));
  await assert.rejects(ask("x", "k", async () => ({ ok: false, status: 429 })), /429/);
});

test("a clear question gets the prepared answer and the chat is not stored", async (t) => {
  const d = desk(t);
  await agree(d.env);
  d.sent.length = 0;
  await handle(text("สำรองข้อมูลยังไงครับ ลับมาก"), d.env, 1e12, sure());
  assert.deepEqual(d.said(), [full("backup", "th")]);
  assert.equal(d.told().length, 0);
  const all = JSON.stringify(["people", "events", "counts"].map((x) => d.env.DB.raw.prepare("SELECT * FROM " + x).all()));
  assert.ok(!all.includes("ลับมาก") && !all.includes("Ucustomer"));
});

test("nothing typed reaches Jev before the person agrees, and they can take it back", async (t) => {
  const d = desk(t);
  await handle(text("กล้องไม่นับ"), d.env, 1e12, never);
  await handle(tap("refuse:th"), d.env, 1e12, never);
  await handle(text("กล้องไม่นับ"), d.env, 1e12, never);
  await handle(tap("topic:th:camera_count"), d.env, 1e12, never);
  await handle(tap("agree:th"), d.env, 1e12, never);
  await handle(text("สำรองยังไง"), d.env, 1e12, sure());
  await handle(text("ไม่ให้อ่าน"), d.env, 1e12, never);
  await handle(text("สำรองยังไง"), d.env, 1e12, never);
  await handle(text("เจ็บหน้าอก"), d.env, 1e12, never);
  assert.deepEqual(d.said(), [say.consent.th, say.refused.th, say.consent.th, full("camera_count", "th"), say.agreed.th, full("backup", "th"), say.refused.th, say.consent.th, say.danger.th]);
});

test("the same event twice is answered once", async (t) => {
  const d = desk(t), e = text("backup?");
  await agree(d.env);
  d.sent.length = 0;
  await handle(e, d.env, 1e12, sure());
  await handle(e, d.env, 1e12, sure());
  assert.deepEqual(d.said(), [full("backup", "en")]);
});

test("unclear: asks once, then a person; the bot stays quiet until released or 12 hours pass", async (t) => {
  const d = desk(t), now = 1e12, vague = sure({ fits: 0.4 });
  await agree(d.env);
  d.sent.length = 0;
  await handle(text("มันไม่ได้อะ"), d.env, now, vague);
  await handle(text("ก็ไม่ได้ไง"), d.env, now + 1000, vague);
  assert.deepEqual(d.said(), [say.ask.th, say.human.th]);
  assert.equal(d.told().length, 1);
  await handle(text("ฮัลโหล"), d.env, now + 2000, never);
  assert.equal(d.said().length, 2);
  await handle(tap("bot:th"), d.env, now + 3000, never);
  await handle(text("สำรองยังไง"), d.env, now + 4000, sure());
  assert.deepEqual(d.said().slice(2), [say.back.th, full("backup", "th")]);
  await handle(text("คุยกับคน"), d.env, now + 5000, never);
  assert.equal(d.told().length, 1, "one notice an hour");
  await handle(text("สำรองยังไง"), d.env, now + 13 * 3600e3, sure());
  assert.equal(d.said().at(-1), full("backup", "th"));
});

test("danger is answered without Jev, while waiting for a person, and without the database", async (t) => {
  const d = desk(t), now = 1e12;
  await agree(d.env);
  d.sent.length = 0;
  await handle(text("คุยกับคน"), d.env, now, never);
  await handle(text("เจ็บหน้าอกมาก"), d.env, now + 1, never);
  await handle(text("เจ็บหน้าอกมาก"), d.env, now + 2, never);
  assert.deepEqual(d.said().slice(1), [say.danger.th, say.danger.th]);
  assert.equal(d.told().length, 2);
  d.env.DB = { prepare() { throw Error("down"); } };
  await handle(text("I can't breathe"), d.env, now + 3, never);
  await handle(text("กล้องไม่นับ"), d.env, now + 4, never);
  assert.deepEqual(d.said().slice(3), [say.danger.en, say.human.th]);
});

test("Jev failure, files and money matters go to a person", async (t) => {
  for (const [e, judge] of [[text("กล้องไม่นับ"), async () => { throw Error("Jev HTTP 500"); }], [event({ message: { type: "image" } }), never], [text("ขอเงินคืน"), sure({ person: 0.9 })]]) {
    const d = desk(t);
    await agree(d.env);
    d.sent.length = 0;
    await handle(e, d.env, 1e12, judge);
    assert.deepEqual(d.said(), [say.human.th]);
    assert.equal(d.told().length, 1);
    t.mock.restoreAll();
  }
});

test("caps: 20 an hour per person, 500 a day in all", async (t) => {
  const d = desk(t);
  await agree(d.env);
  d.sent.length = 0;
  let calls = 0;
  const judge = async () => (calls++, sure()());
  for (let i = 0; i < 22; i++) await handle(text("backup"), d.env, 1e12 + i, judge);
  assert.equal(calls, 20);
  d.env.DB.raw.exec("UPDATE counts SET n = 500 WHERE name = 'jev'");
  await handle({ ...tap("agree:th"), source: { type: "user", userId: "Uother" } }, d.env, 1e12, never);
  await handle({ ...text("backup"), source: { type: "user", userId: "Uother" } }, d.env, 1e12 + 50, judge);
  assert.equal(calls, 20);
});

test("buttons work without Jev, and groups and stickers are left alone", async (t) => {
  const d = desk(t);
  await handle(event({ type: "follow" }), d.env, 1e12, never);
  await handle(tap("menu:en:camera"), d.env, 1e12, never);
  await handle(tap("topic:en:camera_open"), d.env, 1e12, never);
  await handle(tap("menu:th:heart"), d.env, 1e12, never);
  await handle(tap("topic:th:toString"), d.env, 1e12, never);
  await handle(event({ message: { type: "sticker" } }), d.env, 1e12, never);
  await handle({ ...text("เจ็บหน้าอก"), source: { type: "group", userId: "U", groupId: "G" } }, d.env, 1e12, never);
  assert.deepEqual(d.said(), [say.welcome.th, say.pick.en, full("camera_open", "en"), full("heart_rate", "th")]);
  for (const x of d.sent) for (const i of x.messages[0].quickReply?.items || []) assert.match(i.action.data, /^(person|bot|agree|refuse):(th|en)$|^(menu|topic):(th|en):\w+$/);
});

test("old rows are cleared after seven days", async (t) => {
  const d = desk(t);
  await handle(text("backup"), d.env, Date.now() - 8 * 86400e3, sure());
  await worker.scheduled({}, d.env);
  for (const x of ["people", "events"]) assert.equal(d.env.DB.raw.prepare("SELECT count(*) n FROM " + x).get().n, 0);
});

test("a person waiting can type the words we give them to return to the bot", () => {
  for (const l of ["th", "en"]) assert.ok(wantsBot(say.human[l].match(/“([^”]+)”/)[1]));
  assert.ok(wantsBot("คุยกับบอตครับ"));
  assert.ok(!wantsBot("ไม่อยากคุยกับบอต"));
});

test("every answer offers our staff, and no message names the systems behind the bot", async (t) => {
  const d = desk(t);
  await agree(d.env);
  for (const id of Object.keys(topics)) for (const l of ["th", "en"]) {
    d.sent.length = 0;
    await handle(tap(`topic:${l}:${id}`), d.env, 1e12, never);
    assert.ok(d.sent[0].messages[0].quickReply.items.some((x) => x.action.data === "person:" + l), id);
  }
  for (const x of [...Object.values(topics), ...Object.values(say), ...Object.values(labels)]) for (const l of ["th", "en"]) assert.ok(!/jev|typesafe|cloudflare/i.test(x[l]), x[l]);
  for (const l of ["th", "en"]) assert.ok(wantsPerson(labels.person[l]) && say.unhappy[l].includes(labels.person[l]) && say.welcome[l].includes(labels.person[l]));
});
