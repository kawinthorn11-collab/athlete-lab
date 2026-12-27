import { studio, playClip, stopVoice, rankVoice } from "./coach.js";
import { script } from "./cues.js";
import {
  equipment,
  locations,
  sessionList,
  alternatives,
  stage,
  week,
  dose,
  days,
  titles,
  series,
  phases,
  exercises,
  both,
  gym,
  stopInfo,
} from "./training.js";
import { figure, draw } from "./figures.js";
import { food, menus, slots, totals, adjustment } from "./food.js";
import {
  open,
  fresh,
  save,
  reset,
  pack,
  unpack,
  locked,
  protect,
  shift,
  offset,
  dayKey,
  parseHR,
  hr,
} from "./store.js";
import { startCamera, stopCamera } from "./camera.js";
const $ = (q) => document.querySelector(q),
  main = $("main"),
  dialog = $("dialog");
const icon = (name) =>
  `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const btn = (doIt, html, cls = "", extra = "") =>
  `<button type="button" data-do="${doIt}" class="${cls}" ${extra}>${html}</button>`;
const ico = (action, name, aria, cls = "") =>
  btn(action, icon(name), "square " + cls, `aria-label="${aria}"`);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll(">", "&gt;");
const pad = (x) => String(x).padStart(2, "0");
const clock = (ms) => {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return pad(Math.floor(s / 60)) + ":" + pad(s % 60);
};
const when = (t) =>
  new Date(t).toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const short = (key) =>
  new Date(key + "T12:00").toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
  });
const sum = (xs, f) => xs.reduce((acc, x) => acc + f(x), 0);
const elapsed = (a) =>
  a.elapsed + (a.since === null ? 0 : Math.max(0, Date.now() - a.since));
const dateAt = (t) => dayKey(new Date(t));
const section = (title, other = "") =>
  `<div class="row between"><h2>${title}</h2>${other}</div>`;
const headline = (title, sub) =>
  `<div class="pagehead"><h1>${title}</h1><p>${sub}</p></div>`;
const tabs = [
  ["house", "หน้าหลัก"],
  ["calendar-days", "โปรแกรม"],
  ["dumbbell", "คลังท่า"],
  ["utensils", "อาหาร"],
  ["activity", "สถิติ"],
];
const input = (
  id,
  label,
  value = "",
  min = 0,
  max = 500,
  step = "any",
  req = false,
) =>
  `<label>${label}<input type="number" inputmode="${step === 1 ? "numeric" : "decimal"}" id="${id}" min="${min}" max="${max}" step="${step}" value="${esc(value ?? "")}" ${req ? "required" : ""}></label>`;
const select = (id, label, pairs, v) =>
  `<label>${label}<select id="${id}">${pairs.map(([value, name]) => `<option value="${esc(value)}" ${value === v ? "selected" : ""}>${esc(name)}</option>`).join("")}</select></label>`;
const toggle = (id, text, v) =>
  `<label class="toggle"><input id="${id}" type="checkbox" ${v ? "checked" : ""}>${text}</label>`;
let db,
  page = 0,
  w = 1,
  d = 0,
  mealDay = (new Date().getDay() + 6) % 7,
  focusMove = "",
  animation = 0,
  toastId,
  voices = [],
  previewCue = "intro",
  ready = false,
  summary = null,
  busy = false,
  lockedData = null,
  foodTab = 0,
  libraryFilter = "all",
  previewHR = null,
  backup = null;
const current = () =>
  Math.min(
    12,
    Math.max(1, Math.floor(offset(db.profile.anchor, dayKey()) / 7) + 1),
  );
const weekDate = (i = 0, n = w) => shift(db.profile.anchor, (n - 1) * 7 + i);
const currentKind = () => week(w, db.profile.split)[d];
function today() {
  w = current();
  d = Math.max(0, Math.min(6, offset(weekDate(), dayKey())));
  if (offset(weekDate(), dayKey()) > 6) d = 6;
}
function toast(s) {
  clearTimeout(toastId);
  const el = dialog.open ? $("#msg") : $("#notice");
  el.textContent = s;
  toastId = setTimeout(() => (el.textContent = ""), 4800);
}
function warning() {
  $("#danger").textContent =
    "บันทึกไม่ได้ อาจมีการแก้ไขในแท็บอื่นหรือพื้นที่เต็ม ส่งออกข้อมูลก่อนปิด แล้วเปิดใหม่อีกครั้ง";
}
function persist() {
  return save(db).catch(() => {
    warning();
    return false;
  });
}
function close() {
  if ($("#rate") || focusMove) stopVoice();
  stopCamera();
  cancelAnimationFrame(animation);
  animation = 0;
  focusMove = "";
  if (dialog.open) dialog.close();
  dialog.replaceChildren();
  $("#notice").textContent = "";
}
function modal(title, content) {
  close();
  dialog.innerHTML = `<div class="row between modalhead"><h2 id="dialogTitle">${title}</h2>${ico("close", "x", "ปิด")}</div><div class="modalbody">${content}</div><div id="msg" role="status"></div>`;
  dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  close();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      close();
  }
});
function nav(n, top = true) {
  close();
  summary = null;
  page = Number(n);
  render();
  if (top) {
    $("#scroll").scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}
function render() {
  if (!db) return;
  const running = db.active || db.timer;
  $("#tools").innerHTML =
    `<span class="connection" role="status">${ready ? icon("circle-check") + " ออฟไลน์ได้" : navigator.onLine ? "ออนไลน์" : "ออฟไลน์"}</span>${ico("voice", db.voice.muted ? "volume-x" : "volume-2", "เสียงโค้ช")}${ico("profile", "user-round", "โปรไฟล์และข้อมูล", "profile")}`;
  $("nav").innerHTML =
    `<div>${tabs.map(([i, label], n) => btn("nav:" + n, icon(i) + `<span>${n === 0 && running ? "กำลังฝึก" : label}</span>`, n === page ? "selected" : "", n === page ? 'aria-current="page"' : "")).join("")}</div>`;
  main.innerHTML =
    (page !== 0 && running
      ? btn(
          "nav:0",
          icon("timer") + ' กลับไปฝึก <span id="elapsed"></span>',
          "return",
        )
      : "") + [home, program, library, nutrition, stats][page]();
  tick();
}
function dayStrip() {
  const plan = week(w, db.profile.split);
  return `<div class="calendar"><div class="row between weektop">${btn("nav:1", `Week ${pad(w)} <span>/ 12</span> ${icon("chevron-down")}`, "weeklink")}<div class="row">${ico("week:-1", "chevron-left", "สัปดาห์ก่อนหน้า")}${btn("today", short(weekDate()) + " – " + short(weekDate(6)), "dates", `aria-label="${short(weekDate())} – ${short(weekDate(6))} กลับสัปดาห์ปัจจุบัน"`)}${ico("week:1", "chevron-right", "สัปดาห์ถัดไป")}</div></div>
 <div class="days">${plan
   .map((k, i) => {
     const key = weekDate(i),
       done =
         db.log.some((x) => dateAt(x.end) === key && x.sets.length) ||
         db.cardio.some((x) => dateAt(x.end) === key);
     return btn(
       "day:" + i,
       `<span>${["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"][i]}</span> <b>${key.slice(-2)}</b>${done ? icon("check") : `<i class="${series[k] ? "strength" : k === "R" ? "off" : "aerobic"}"></i>`}<span class="sr-only">${days[i]} ${short(key)} ${titles[k]}${done ? " บันทึกแล้ว" : ""}</span>`,
       (d === i ? "active " : "") + (key === dayKey() ? "now" : ""),
       `aria-pressed="${d === i}"`,
     );
   })
   .join("")}</div></div>`;
}
function moveRow(id, i, detail) {
  const [name, muscle] = exercises[id];
  return btn(
    "move:" + id,
    `<span class="thumb">${figure(id, ["squat", "hinge", "air", "split", "wall", "pullover"].includes(id) ? 0 : 1)}</span><span class="grow"><strong>${name}</strong><small>${detail || muscle}</small></span>${icon("chevron-right")}`,
    "move",
  );
}
function locationSelector() {
  const home = db.profile.place === "home";
  return `<div class="place"><div class="where" role="group" aria-label="สถานที่ฝึก">${Object.entries(
    locations,
  )
    .map(([k, name]) =>
      btn(
        "place:" + k,
        icon(k === "gym" ? "dumbbell" : "house") + name,
        "",
        `aria-pressed="${k === db.profile.place}"`,
      ),
    )
    .join(
      "",
    )}</div>${home ? btn("gear", icon("sliders-horizontal") + " อุปกรณ์", "link") : "<small>06:00–09:00</small>"}</div>`;
}
function homeKit() {
  return `<details><summary>อุปกรณ์ที่บ้าน</summary><p>${db.profile.gear.map((k) => equipment[k]).join(" · ") || "ใช้เฉพาะน้ำหนักตัว"} เลือกใช้อุปกรณ์ที่ตรวจแล้วว่ามั่นคงเท่านั้น ไม่ต้องมีม้านั่งหรือแร็ก บาร์โหนสูงเกินให้เลือกท่าอื่นแทน</p>${btn("gear", "จัดอุปกรณ์", "wide")}</details>`;
}
function home() {
  if (db.active) return workout(db.active);
  if (db.timer) return conditioning(db.timer);
  if (summary) return summaryPage(summary);
  const k = currentKind(),
    list = sessionList(k, db.profile.place, db.profile.gear),
    plan = dose(w, db.profile.easy),
    phase = stage(w),
    isRest = k === "R";
  const date = weekDate(d),
    todayKey = dayKey(),
    selected =
      date === todayKey
        ? "วันนี้"
        : date === shift(todayKey, 1)
          ? "พรุ่งนี้"
          : short(date);
  const [line1, line2] =
    k === "A" || k === "B"
      ? ["Full", "Body " + k]
      : k === "C"
        ? ["Basket", "ball"]
        : titles[k].split(" ");
  const mins = plan.sets === 1 ? 25 : plan.sets === 2 ? 40 : 55;
  const n = db.log.filter(
    (x) =>
      x.sets.length &&
      offset(weekDate(), dateAt(x.end)) >= 0 &&
      offset(weekDate(), dateAt(x.end)) < 7,
  ).length;
  const target = week(w, db.profile.split).filter((x) => series[x]).length;
  return (
    dayStrip() +
    locationSelector() +
    `<div class="dashboard"><div class="feature"><section class="hero">
 <img src="./drive.png" alt="" fetchpriority="high">
 <div class="heroContent"><div class="session"><i></i>${selected} · ${list ? "เวทเทรนนิ่ง" : isRest ? "ฟื้นฟู" : "คาร์ดิโอ"}</div>
 <h1 class="${line1.length > 4 ? "long" : ""}">${line1}<br>${line2}</h1>
 <div class="meta">${list ? icon("clock-3") + " ~" + mins + " นาที " + icon("dumbbell") + " " + list.length + " ท่า" : isRest ? "พักเต็มวัน" : icon("clock-3") + [" 10–15 นาที", " 15–20 นาที", " 16–24 นาที"][phase]}</div>
 </div><div class="heroBottom">${btn(list ? "start" : isRest ? "checkin" : "cardio:" + k, icon(isRest ? "activity" : "play") + (list ? "เริ่มฝึก" : isRest ? "เช็กความพร้อม" : "เริ่มจับเวลา") + icon("arrow-right"), "primary launch")}</div>
 </section>
 <div class="progressLine"><div class="row between"><span>เฟส 0${phase + 1} &nbsp; / &nbsp; ${phases[phase][1]}</span>${btn("nav:1", "ดูแผน " + icon("arrow-up-right"), "link")}</div><div class="ticks" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i class="${i < w ? "lit" : ""}"></i>`).join("")}</div><small>สัปดาห์ที่ ${w} จาก 12 &nbsp; · &nbsp; ฝึกเวทแล้ว ${n} / ${target} ครั้ง</small></div>
 ${!db.profile.onboard ? btn("profile", icon("sliders-horizontal") + " ตั้งค่าสัปดาห์แรกและระดับการฝึก " + icon("chevron-right"), "flat wide") : ""}
 </div>
 <section class="lineup">${section(list ? "รายการฝึก" : isRest ? "วันพัก" : "ฝึกความอึด", list ? btn("easy", db.profile.easy ? "โหมดเบา" : "ปรับความหนัก", "link") : "")}
 ${list ? `<div class="row subdued">${icon("timer")} วอร์มอัป 5 นาที <span>•</span> ${plan.sets * 5} เซ็ต <span>•</span> คูลดาวน์ 5 นาที</div>` + list.map((id, i) => moveRow(id, i, plan.sets + " เซ็ต × " + plan.reps + " ครั้ง" + (both(id) ? " / ข้าง" : ""))).join("") + `<p>พัก ${plan.rest} วินาทีต่อเซ็ต · หยุดเมื่อยังทำไหวอีก ${plan.rir} ครั้ง (RIR ${plan.rir})</p>` : isRest ? `<p>พักจากเวท เดินสบาย ๆ ถ้าร่างกายพร้อม กินให้ครบและนอนให้พอ</p>` + btn("cardio:W", "เดินเบา ๆ", "wide") : conditioningTips(k, w)}
 ${db.profile.place === "home" ? homeKit() : gym}
 </section></div>`
  );
}
function program() {
  const { split } = db.profile;
  return (
    headline(
      "Training plan",
      db.profile.place === "home"
        ? "12 สัปดาห์ · ที่บ้าน ปรับเวลาได้ตามสะดวก"
        : "12 สัปดาห์ · รอบเช้า 06:00–09:00 น.",
    ) +
    `<div class="columns"><section>
 ${section("เลือกสัปดาห์", btn("profile", "ตั้งค่า " + icon("settings-2"), "link"))}
 ${phases
   .map(
     ([name, th, description], p) =>
       `<div class="phase"><h3>0${p + 1} / ${name} · ${th}</h3><p>${description}</p><div class="grid4">${Array.from(
         { length: 4 },
         (_, i) => {
           const n = p * 4 + i + 1;
           return btn(
             "selectWeek:" + n,
             pad(n),
             w === n ? "active" : "",
             `aria-label="สัปดาห์ ${pad(n)}" aria-pressed="${w === n}"`,
           );
         },
       ).join("")}</div></div>`,
   )
   .join("")}
 <p>สัปดาห์ 4, 8 และ 12 ลดเซ็ตให้ฟื้นตัว ถ้าฟอร์มหลุดให้ลดน้ำหนักหรือเลือกโหมดเบา ไม่ต้องไล่เพิ่มทุกครั้ง</p></section>
 <section>${section("Week " + pad(w), btn("split", split && w > 4 ? "Upper / Lower" : "Full Body A/B", "link"))}
 <p>${split && w > 4 ? "แบ่งบนและล่าง 4 วัน" : "สลับ A/B 3 วัน"} · เลือกวันเพื่อดูรายละเอียด</p>
 ${week(w, split)
   .map((k, i) =>
     btn(
       "planDay:" + i,
       `<span class="dayName">${short(weekDate(i))}</span><b class="grow">${titles[k]}</b><small>${series[k] ? "06:30–07:30" : k === "R" ? "หยุด" : "07:00–07:30"}</small>${icon("chevron-right")}`,
       "planrow",
     ),
   )
   .join("")}
 ${db.profile.place === "home" ? homeKit() : gym}<p>${stopInfo}</p></section></div>`
  );
}
async function start() {
  const kind = currentKind(),
    { place, gear } = db.profile;
  if (db.active || db.timer || !series[kind]) return;
  const now = Date.now();
  db.active = {
    kind,
    place,
    gear: [...gear],
    week: w,
    easy: db.profile.easy,
    start: now,
    since: now,
    elapsed: 0,
    part: "warm",
    phaseAt: 0,
    index: 0,
    list: sessionList(kind, place, gear),
    sets: [],
    draft: ["", "", ""],
    restEnd: null,
  };
  coach("warm", true);
  await persist();
  nav(0);
}
const count = (a) => a.sets.filter((x) => x.index === a.index).length;
function activeHead(a) {
  return `<div class="row between live"><div><strong>${titles[a.kind]} <small class="venue">${locations[a.place] || ""}</small></strong> <span id="elapsed"></span></div>${btn("pause", icon(a.since ? "pause" : "play") + (a.since ? "หยุดชั่วคราว" : "ฝึกต่อ"), "compact")}</div>`;
}
function workout(a) {
  const plan = dose(a.week, a.easy),
    i = a.index,
    id = a.list[i],
    warm = a.part === "warm",
    sets = a.part === "sets",
    rest = a.restEnd !== null;
  const next = count(a) < plan.sets ? id : a.list[i + 1];
  const prev = db.log
    .flatMap((x) => x.sets)
    .filter((x) => x.id === id)
    .at(-1);
  const paused = a.since === null;
  const bar =
    activeHead(a) +
    `<div class="ticks">${a.list.map((k, j) => `<i class="${(sets && j <= i) || a.part === "cool" ? "lit" : ""}"></i>`).join("")}</div>`;
  const finalBtn = btn("finish", "จบการฝึก", "flat");
  const foot = `<div class="row between">${finalBtn}${btn("safety", "คำแนะนำเมื่อมีอาการ " + icon("circle-help"), "link")}</div>`;
  if (paused)
    return (
      bar +
      `<section class="timer"><h1>Paused</h1><p>หยุดนาฬิกาไว้แล้ว ทั้งการฝึกและช่วงพัก</p>${btn("pause", icon("play") + " ฝึกต่อ", "primary wide")}</section>` +
      foot
    );
  if (!sets)
    return (
      bar +
      `<div class="columns workout"><section class="timer"><h1>${warm ? "Warm up" : "Cool down"}</h1><div class="bigtime" id="partTime"></div><p>${warm ? "เดินช้าแล้วค่อยเพิ่มความเร็ว 3 นาที หมุนไหล่และซ้อมย่อตัวเปล่าอีก 2 นาที" : "เดินช้าลงทีละน้อย 5 นาที ปล่อยแขนตามสบาย หายใจต่อเนื่อง"}</p>
 ${btn("speak:" + a.part, icon(db.voice.muted ? "volume-x" : "volume-2") + " ฟังโค้ช", "link")}
 ${btn(warm ? "ready" : "complete", warm ? "เริ่มเซ็ตแรก" : "บันทึกและจบ", "primary wide")}${btn(warm ? "ready" : "complete", "ข้าม" + (warm ? "วอร์มอัป" : "คูลดาวน์"), "flat wide")}</section>
 <section>${section(warm ? "รายการฝึก" : "เซ็ตที่บันทึก")}${warm ? a.list.map((k, j) => moveRow(k, j)).join("") : logDetails(a)}<p>${stopInfo}</p></section></div>` +
      foot
    );
  if (rest)
    return (
      bar +
      `<section class="timer"><h1>Rest</h1><div id="partTime" class="bigtime"></div>
 <p>บันทึกแล้ว ${a.sets.length} เซ็ต · ถัดไป</p><h2>${next ? exercises[next][0] : "Cool down"}</h2>
 ${next ? figure(next, 0) : ""}<div class="row">${btn("moreRest", "+ 30 วินาที", "grow")}${btn("next", "ข้ามเวลาพัก " + icon("skip-forward"), "primary grow")}</div></section>` +
      foot
    );
  const [name, muscle, , , , inhale, exhale] = exercises[id];
  return (
    bar +
    `<div class="columns workout"><section class="movement">
 <span class="kicker">ท่า ${i + 1} / 5 &nbsp; · &nbsp; ${muscle}</span><h1>${name}</h1>
 ${btn("move:" + id, figure(id, 0) + figure(id, 1) + "<span>" + icon("play") + " ดูท่าและตัวเลือก</span>", "compare")}
 <p>เข้าเมื่อ${inhale} · ออกเมื่อ${exhale} · ไม่กลั้นหายใจ</p>
 </section><section>
 ${section("เซ็ต " + (count(a) + 1) + " / " + plan.sets, btn("speak:" + id, icon(db.voice.muted ? "volume-x" : "volume-2") + " โค้ช", "link"))}
 <p>เป้า ${plan.reps} ครั้ง${both(id) ? " ต่อข้าง · ทำครบทั้งสองข้างแล้วบันทึกครั้งเดียว" : ""} · เหลือแรง ${plan.rir} ครั้ง</p>
 ${prev ? "<small>ครั้งก่อน " + prev.reps + " ครั้ง × " + prev.kg + " กก. · RIR " + prev.rir + "</small>" : ""}
 <form id="setForm"><div class="fields">${input("reps", "ครั้ง", a.draft[0], 1, 999, 1, true)}${input("kg", "กก.", a.draft[1], 0, 500, 0.01, true)}${input("rir", "RIR", a.draft[2], 0, 10, 1, true)}</div>
 <small>${id === "barcurl" ? "กรอกน้ำหนักรวมบาร์และแผ่นทั้งสองข้าง" : id === "assisted" ? "ใช้ขาช่วย เท้าติดพื้นตลอด · กรอก 0 กก." : "ใช้น้ำหนักตัวกรอก 0 กก. · ดัมบ์เบลกรอกต่อข้าง"}<br>RIR คือจำนวนครั้งที่คาดว่ายังทำต่อได้ด้วยฟอร์มที่ดี</small>
 <button class="primary wide">${icon("check")} บันทึกเซ็ต</button></form>
 <div class="row between">${btn("swap", "เปลี่ยนท่า", "flat")}${btn("skip", "ข้ามท่านี้ " + icon("skip-forward"), "flat")}</div>
 ${a.sets
   .filter((s) => s.index === i)
   .map((s) => `<small>${s.reps} ครั้ง × ${s.kg} กก. · RIR ${s.rir}</small>`)
   .join("")}
 </section></div>` +
    foot
  );
}
function changeExercise(a) {
  const id = a.list[a.index];
  a.draft = [
    "",
    !["ดัมบ์เบล", "บาร์เบล"].some((tool) => exercises[id][2].includes(tool))
      ? "0"
      : "",
    "",
  ];
}
async function advance(skip = false) {
  const a = db.active;
  if (!a || !a.since || a.part !== "sets") return;
  a.restEnd = null;
  if (skip || count(a) >= dose(a.week, a.easy).sets) {
    if (a.index === 4) {
      a.part = "cool";
      a.phaseAt = elapsed(a);
    } else {
      a.index++;
      changeExercise(a);
    }
  }
  await persist();
  nav(0);
  coach(a.part === "sets" ? a.list[a.index] : "cool", true);
}
async function addSet() {
  const a = db.active;
  if (!a || !a.since || a.part !== "sets" || a.restEnd !== null) return;
  const [reps, kg, rir] = ["reps", "kg", "rir"].map((x) =>
    Number($("#" + x).value),
  );
  stopVoice();
  a.sets.push({ id: a.list[a.index], index: a.index, reps, kg, rir });
  a.draft = [String(reps), String(Math.round(kg * 100) / 100), ""];
  const plan = dose(a.week, a.easy);
  if (a.index === 4 && count(a) >= plan.sets) await advance();
  else {
    a.restEnd = elapsed(a) + plan.rest * 1000;
    await persist();
    nav(0);
  }
}
function tick() {
  if (!db) return;
  const a = db.active || db.timer;
  if (!a) return;
  const t = elapsed(a),
    left = a.restEnd != null ? a.restEnd - t : 300000 - (t - a.phaseAt);
  if ($("#elapsed")) $("#elapsed").textContent = clock(t);
  if ($("#partTime"))
    $("#partTime").textContent = clock(Math.ceil(left / 1000) * 1000);
  if ($("#cardioTime")) $("#cardioTime").textContent = clock(t);
  if (
    !busy &&
    a.since &&
    a.restEnd != null &&
    left <= 0 &&
    !dialog.open &&
    page === 0
  )
    advance();
}
async function finish() {
  const a = db.active;
  if (!a) return;
  const { kind, week, easy, start, list, sets, place, gear } = a;
  summary = {
    kind,
    week,
    easy,
    start,
    list,
    sets,
    place,
    gear,
    elapsed: elapsed(a),
    end: Date.now(),
  };
  if (sets.length) db.log.push(summary);
  db.active = null;
  await persist();
  close();
  render();
  $("#scroll").scrollTo(0, 0);
}
function logDetails(a) {
  return (
    a.list
      .map((id, i) => {
        const sets = a.sets.filter((x) => x.index === i);
        return !sets.length
          ? ""
          : `<div class="logged"><b>${exercises[id][0]}</b>${sets.map((s) => `<small>${s.reps} ครั้ง · ${s.kg} กก. · RIR ${s.rir}</small>`).join("")}</div>`;
      })
      .join("") || "<p>ยังไม่มีเซ็ต จึงไม่นับเป็นครั้งฝึก</p>"
  );
}
function summaryPage(a) {
  return (
    headline(
      "Session recap",
      titles[a.kind] + " · " + locations[a.place] + " · " + when(a.end),
    ) +
    `<div class="columns"><section><div class="bigtime">${clock(a.elapsed)}</div><h2>${a.sets.length} เซ็ต · ${sum(a.sets, (x) => x.reps)} ครั้งตามบันทึก</h2><p>ท่าสองข้างนับจำนวนครั้งต่อข้างเพียงครั้งเดียว</p>${btn("checkin", "บันทึกความเหนื่อย", "primary wide")}${btn("nav:0", "กลับหน้าหลัก", "wide flat")}</section><section>${logDetails(a)}</section></div>`
  );
}
function conditioningTips(k, n) {
  return `<p>${k === "W" ? (db.profile.place === "home" ? "เดินบนพื้นราบในบริเวณปลอดภัย ถ้าอยู่ในห้องให้เดินอยู่กับที่ ระดับที่ยังพูดเป็นประโยคได้" : "เดินบนพื้นเรียบหรือลู่วิ่ง คุมความเร็วให้ยังพูดเป็นประโยคได้") : phases[stage(n)][2]}</p><p>เริ่มและจบด้วยเดินช้า 5 นาที ไม่ทดสอบสปรินต์เต็มแรง ถ้าพูดได้แค่คำสั้น ๆ ให้ลดความเร็วหรือพัก</p><p>${stopInfo}</p>`;
}
function conditioning(a) {
  return (
    activeHead(a) +
    `<section class="timer"><h1>${titles[a.kind]}</h1><div class="bigtime" id="cardioTime"></div>
 ${btn("stopCardio", "จบและบันทึกเวลา", "primary wide")}${btn("discardTimer", "ยกเลิกโดยไม่บันทึก", "flat wide")}
 ${conditioningTips(a.kind, a.week ?? current())}</section>`
  );
}
function library() {
  const types = [
    ["all", "ทั้งหมด"],
    ["upper", "ช่วงบน"],
    ["lower", "ช่วงล่าง"],
    ["body", "น้ำหนักตัว"],
    ["home", "ที่บ้าน"],
  ];
  const items = Object.keys(exercises).filter(
    (id) =>
      libraryFilter === "all" ||
      (libraryFilter === "home"
        ? ["A", "B", "U", "L"].some((k) =>
            sessionList(k, "home", db.profile.gear).includes(id),
          )
        : libraryFilter === "body"
          ? ["น้ำหนักตัว", "ผนังมั่นคง"].includes(exercises[id][2])
          : [
              "air",
              "squat",
              "split",
              "raise",
              "seated",
              "bridge",
              "hinge",
              "freehinge",
            ].includes(id) ===
            (libraryFilter === "lower")),
  );
  return (
    headline("Exercise lab", "แตะดูจังหวะฝึก เทคนิค การหายใจ และท่าทดแทน") +
    `<div class="row between wraprow"><div class="segments">${types.map(([key, name]) => btn("filter:" + key, name, libraryFilter === key ? "active" : "")).join("")}</div>${btn("scan", icon("scan-line") + " เช็กแนวสควอต", "outline")}</div><div class="catalog">${items.map((id, i) => moveRow(id, i, exercises[id][1] + " / " + exercises[id][2])).join("")}</div>${db.profile.place === "home" ? homeKit() : gym}`
  );
}
function move(id) {
  const [name, muscle, equip, tech, error, inhale, exhale, , fallback] =
    exercises[id];
  const { place, gear } = db.active || db.profile;
  const alt = alternatives(id, place, gear)[0] || fallback;
  modal(
    name,
    `<b class="accent">${muscle}</b><p>${equip}${["w", "reverse"].includes(id) ? " · ภาพมองจากด้านบน" : id === "assisted" ? " · ภาพด้านหน้า" : " · ภาพด้านข้าง"}</p>
 <div class="demo">${figure(id, 0)}<output id="breath"></output></div>
 <div class="row"><button id="playDemo" aria-label="เล่นหรือหยุดภาพ" data-do="demo" class="square">${icon("play")}</button><input type="range" id="frame" aria-label="จังหวะท่า" min="0" max="100" value="0">${ico("speak:" + id, "volume-2", "ฟังโค้ชภาษาอังกฤษ")}</div>
 <p>${tech}</p><b>หายใจเข้าเมื่อ${inhale} ออกเมื่อ${exhale}</b><p>ไม่กลั้นหายใจ · ระวัง${error}</p>
 ${btn("move:" + alt, "ทางเลือก · " + exercises[alt][0] + " " + icon("chevron-right"), "wide")}
 ${["squat", "air"].includes(id) ? btn("scan", icon("scan-line") + " เช็กแนวเข่า", "flat wide") : ""}`,
  );
  focusMove = id;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) animate();
  else frame(0);
}
function frame(t, up = true) {
  if (!focusMove) return;
  $(".demo svg").innerHTML = draw(focusMove, t);
  const slider = $("#frame");
  slider.value = Math.round(t * 100);
  slider.dataset.direction = up ? "up" : "down";
  slider.dataset.last = slider.value;
  $("#breath").textContent =
    (up ? "ออก · " : "เข้า · ") + exercises[focusMove][up ? 6 : 5];
}
function animate() {
  const slider = $("#frame");
  const phase = (Math.acos(1 - Number(slider.value) / 50) * 2000) / Math.PI;
  const now =
    performance.now() -
    (slider.dataset.direction === "down" ? 4000 - phase : phase);
  $("#playDemo").innerHTML = icon("pause");
  function run(t) {
    const cycle = (t - now) % 4000;
    frame((1 - Math.cos((cycle * Math.PI) / 2000)) / 2, cycle < 2000);
    animation = requestAnimationFrame(run);
  }
  animation = requestAnimationFrame(run);
}
function stopDemo() {
  cancelAnimationFrame(animation);
  animation = 0;
  $("#playDemo").innerHTML = icon("play");
}
function voiceList() {
  try {
    return window.speechSynthesis && window.SpeechSynthesisUtterance
      ? speechSynthesis
          .getVoices()
          .filter((v) => v.localService && /^en(-|_|$)/i.test(v.lang))
          .sort((a, b) => rankVoice(a) - rankVoice(b))
      : [];
  } catch {
    return [];
  }
}
// Browsers can expose an empty list on first use, then deliver voices asynchronously.
function refreshVoices() {
  if (!dialog.open || !$("#chosen") || voices.length) return;
  voices = voiceList();
  if (!voices.length) return;
  const selector = $("#chosen");
  for (const [i, x] of voices.entries()) {
    selector.add(new Option("TTS · " + x.name + " · " + x.lang, String(i)));
  }
  $("#ttsNote").textContent =
    "US Coach เป็นคลิปเสียงที่สร้างไว้ในแอป ส่วน TTS ใช้เสียงที่ติดตั้งบนเครื่อง";
  $('[data-do="retryTTS"]')?.remove();
}
window.speechSynthesis?.addEventListener?.("voiceschanged", refreshVoices);
function voiceOptions(id = "intro") {
  previewCue = id;
  voices = voiceList();
  if (!voices.length && window.speechSynthesis) setTimeout(refreshVoices, 1000);
  const v = db.voice,
    selected = voices.findIndex((x) => x.voiceURI === v.name);
  const picks = [
    [studio, "US Coach · เสียงชายอเมริกัน"],
    ...voices.map((x, i) => [i, "TTS · " + x.name + " · " + x.lang]),
  ];
  modal(
    "English coach",
    `
 <div class="voiceTitle">${icon("volume-2")} US Coach</div>
 <p>เสียงชายอเมริกันวัยหนุ่ม โทนหนักแน่น กระชับ มีคำแนะนำเฉพาะท่าและจังหวะหายใจ</p>
 ${select("chosen", "เสียงโค้ช", picks, selected < 0 ? studio : selected)}
 ${!voices.length ? '<small id="ttsNote">ไม่มีเสียงอังกฤษในเครื่องผ่าน TTS หรือเบราว์เซอร์ไม่รองรับ ยังใช้คลิป US Coach ได้</small>' + btn("retryTTS", "ตรวจ TTS อีกครั้ง", "flat") : "<small>US Coach เป็นคลิปเสียงที่สร้างไว้ในแอป ส่วน TTS ใช้เสียงที่ติดตั้งบนเครื่อง</small>"}
 ${select(
   "rate",
   "ความเร็ว",
   [0.6, 0.8, 0.9, 1, 1.1, 1.25, 1.5].map((r) => [r, r + "×"]),
   v.rate,
 )}
 <div class="row">${btn("testVoice", icon("play") + (previewCue === "intro" ? " ทดลองฟัง" : " ฟังคำแนะนำ"), "grow")}${btn("stopVoice", "หยุด", "compact")}</div>
 ${toggle("coachEnabled", "เปิดเสียงโค้ชระหว่างฝึก", !v.muted)}
 <small>iOS อาจหยุดเสียงเมื่อล็อกจอหรือสลับแอป ถ้าเสียงไม่เริ่มเอง ให้แตะปุ่มโค้ชในหน้าเซ็ต</small>
 ${btn("saveVoice", "บันทึก", "primary wide")}`,
  );
}
function speak(voice, rate, text) {
  if (!voice) return toast("ไม่มีเสียงอังกฤษในเครื่อง");
  try {
    stopVoice();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = rate;
    u.onerror = (e) => {
      if (!["interrupted", "canceled"].includes(e.error))
        toast("เล่นเสียงไม่ได้ ใช้คำแนะนำบนจอ");
    };
    speechSynthesis.speak(u);
  } catch {
    toast("เบราว์เซอร์ไม่รองรับเสียง");
  }
}
function coach(id, auto = false) {
  const v = db.voice;
  if (v.muted) {
    if (!auto) voiceOptions(id);
    return;
  }
  if (!v.name || v.name === studio) {
    playClip(id, v.rate, toast);
    return;
  }
  const voice = voiceList().find((x) => x.voiceURI === v.name);
  if (!voice) {
    if (!auto) voiceOptions(id);
    else toast("ไม่พบเสียงที่เลือก ลองเลือกเสียงใหม่");
    return;
  }
  speak(voice, v.rate, script[id]);
}
function recentChecks() {
  return db.checks
    .filter(
      (x) => offset(x.date, dayKey()) >= 0 && offset(x.date, dayKey()) < 14,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}
function dish(i, label = "") {
  const [name, ingredients, g, price, swap] = food[i];
  return `<details class="dish"><summary><span class="grow">${label ? "<small>" + label + "</small>" : ""}${name}</span><b>${g} g</b></summary><p>${ingredients}</p><p>ประมาณ ${price} บาท · ประหยัดขึ้นด้วยวิธีนี้ — ${swap}</p>${btn("eat:" + i, icon("plus") + " บันทึกว่ากินวันนี้", "outline")}</details>`;
}
function nutrition() {
  const list = menus[mealDay],
    sumPlan = totals(list),
    meals = db.meals.filter((x) => x.date === dayKey());
  const consumed = totals(meals.map((m) => m.id));
  return (
    headline("Fuel plan", "อาหารไทย 7 วัน · เป้าตัวอย่าง 115–145 กรัมโปรตีน / วัน") +
    `<div class="columns"><section>
 <div class="segments">${["แผน 7 วัน", "ทุกเมนู (" + food.length + ")"].map((name, i) => btn("foodTab:" + i, name, i === foodTab ? "active" : "")).join("")}</div>
 ${
   foodTab
     ? food.map((_, i) => dish(i)).join("")
     : `<div class="grid7">${["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"].map((a, i) => btn("menu:" + i, a, i === mealDay ? "active" : "", `aria-label="${a} ${days[i]}"`)).join("")}</div>
 <div class="macro"><strong>${sumPlan.protein} g</strong> ตามแผน · ฿${sumPlan.min}–${sumPlan.max}</div>
 ${list.map((i, k) => dish(i, slots[k])).join("")}`
 }
 </section><section>
 ${section("ที่กินวันนี้", btn("checkin", "เช็กพลังงาน", "link"))}
 <div class="macro"><strong>${consumed.protein} g</strong> จาก ${meals.length} มื้อที่บันทึก</div>
 ${meals.length ? meals.map((m) => `<div class="row between meal"><span>${food[m.id][0]}</span>${ico("uneat:" + db.meals.indexOf(m), "minus", "ลบมื้อ " + food[m.id][0])}</div>`).join("") : "<p>กดชื่อเมนูเพื่อดูปริมาณและบันทึกเฉพาะที่กินจริง</p>"}
 <h3>ปรับตามร่างกาย</h3><p>${adjustment(recentChecks())}</p>
 <details open><summary>กินอย่างไรในวันฝึกเช้า</summary>
 <p>ถ้าหิวก่อนฝึก เลือกของว่างที่ย่อยง่ายตามเวลาที่มี ไม่ต้องอดอาหาร หลังฝึกกินมื้อเช้าที่มีข้าวหรือขนมปังกับโปรตีน เติมผัก ผลไม้ ไขมัน และน้ำให้พอตลอดวัน วันพักย้ายของว่างได้</p>
 <p>น้ำหนักเนื้อสัตว์เป็นส่วนกินได้หลังปรุง ตัวเลขโปรตีนและราคาประมาณต่อจาน ไม่ใช่ราคาหน้าร้าน การเปลี่ยนวัตถุดิบทำให้ยอดต่างไป แผนนี้ไม่ได้กำหนดเพดานพลังงานหรือโปรตีนเฉพาะบุคคล หากอายุต่ำกว่า 18 ปี มีโรคไตหรือข้อจำกัดอาหาร คุยกับผู้เชี่ยวชาญก่อนใช้เป้านี้</p></details>
 <details><summary>แผนทั้งสัปดาห์</summary>${menus.map((m, i) => btn("menu:" + i, days[i] + " · " + totals(m).protein + " g", "flat wide")).join("")}</details>
 </section></div>`
  );
}
function chart(label, samples, max = 0) {
  if (!samples.length) return "<p>ยังไม่มีข้อมูล" + label + "</p>";
  const data = samples.slice(-14),
    top = max || Math.max(...data.map((x) => x[1]), 1);
  return `<h3>${label}</h3><div class="chart">${data.map(([date, val]) => `<div><b>${val}</b><i style="height:${(val / top) * 80}px"></i><small>${date.slice(-2)}/${date.slice(5, 7)}</small></div>`).join("")}</div>`;
}
const sampleTime = (t) =>
  new Date(t).toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
function pulsePlot(samples) {
  if (samples.length < 2) return "";
  const first = samples[0].at,
    last = samples.at(-1).at;
  const values = samples.map((x) => x.bpm),
    low = Math.min(...values),
    high = Math.max(...values);
  const height = high - low;
  const x = (at) => 8 + (284 * (at - first)) / (last - first);
  const y = (bpm) => (height ? 83 - (75 * (bpm - low)) / height : 45);
  return `<figure class="measure"><figcaption>ชีพจร ${samples.length} ค่าล่าสุด · ${low === high ? low : low + "–" + high} BPM</figcaption>
 <svg viewBox="0 0 300 91" aria-hidden="true"><path d="M5 8 H295 M5 45 H295 M5 83 H295" stroke="currentColor" stroke-opacity="0.2" stroke-dasharray="3 4"/>
 ${samples.map((p) => `<circle cx="${x(p.at)}" cy="${y(p.bpm)}" r="3" fill="var(--lime)"/>`).join("")}</svg>
 <small>ซ้ายไปขวาตามเวลาวัด · ไม่เติมค่าระหว่างจุด</small>
 <small>${sampleTime(first)} – ${sampleTime(last)}</small></figure>`;
}
function stats() {
  const last = db.pulse.at(-1);
  const events = [...db.log, ...db.cardio].sort((a, b) => b.end - a.end);
  const timeMap = {};
  for (const a of events) {
    let key = dateAt(a.end);
    timeMap[key] = (timeMap[key] || 0) + a.elapsed;
  }
  const cardio = db.timer || db.active;
  return (
    headline("Performance", "ประวัติการฝึกและการฟื้นตัวจากบันทึกในเครื่อง") +
    `<div class="columns"><section>${section("ความพร้อม", btn("checkin", "เช็กวันนี้ " + icon("plus"), "link"))}
 ${chart(
   "ความเหนื่อย / 10 · 14 วันล่าสุด",
   recentChecks().map((x) => [x.date, x.effort]),
   10,
 )}
 ${chart(
   "นาทีฝึก · 14 วันฝึกล่าสุด",
   Object.keys(timeMap)
     .sort()
     .map((k) => [k, Math.round(timeMap[k] / 6000) / 10]),
 )}
 <details><summary>ผลเช็กและน้ำหนัก</summary>${
   [...db.checks]
     .reverse()
     .map(
       (x) =>
         `<p>${x.date} · ${x.effort}/10 · ${talkNames[x.talk]} ${x.kg ? " · " + x.kg + " กก." : ""}</p>`,
     )
     .join("") || "<p>ยังไม่มีบันทึก</p>"
 }</details>
 <h2>เดินและบาส</h2>
 ${cardio ? btn("nav:0", "กลับไปฝึกต่อ", "wide") : `<div class="row">${btn("cardio:W", icon("footprints") + " เดิน", "grow")}${btn("cardio:C", icon("timer") + " บาส", "grow")}</div>`}
 <details><summary>Talk test และระดับการฝึก</summary><p>ระดับปานกลางยังพูดเป็นประโยคได้แต่ร้องเพลงลำบาก ถ้าพูดได้ไม่กี่คำให้ผ่อนลง</p>${conditioningTips("C", current())}</details>
 <h2>Heart rate</h2>
 <div class="macro">${icon("heart-pulse")} <strong>${last?.bpm ?? "—"}</strong> BPM</div>
 <small>${last ? last.source + " · " + sampleTime(last.at) : "unavailable · ยังไม่มีการวัด"}</small><p>เว็บอ่าน Apple Health หรือ AirPods Pro 3 โดยตรงไม่ได้ ค่านี้เป็นบันทึกย้อนหลัง ไม่ใช่ชีพจรสด</p>
 <div class="row">${btn("manual", "กรอก BPM", "grow")}${btn("csv", "นำเข้า CSV", "grow")}</div>
 ${pulsePlot(db.pulse.slice(-50))}
 <details><summary>ประวัติชีพจร (${db.pulse.length})</summary>${
   db.pulse
     .slice(-50)
     .reverse()
     .map((x) => `<p>${sampleTime(x.at)} · ${x.bpm} BPM · ${x.source}</p>`)
     .join("") || "<p>ยังไม่มีบันทึก</p>"
 }</details>
 </section><section>${section("ประวัติ", "<small>" + events.length + " ครั้ง</small>")}
 ${events.map((a) => `<details><summary><span class="grow">${titles[a.kind]}<small>${when(a.end)}${a.place ? " · " + locations[a.place] : ""}</small></span>${clock(a.elapsed)}</summary>${a.sets ? logDetails(a) : "<p>เวลาที่จับจริง ไม่รวมช่วงหยุดนาฬิกา</p>"}</details>`).join("") || "<p>จบการฝึกพร้อมเซ็ตอย่างน้อยหนึ่งชุด หรือบันทึกเวลาเดินและบาส เพื่อสร้างกราฟแรก</p>"}
 ${btn("photos", icon("camera") + " ภาพติดตามส่วนตัว", "wide flat")}
 </section></div>`
  );
}
const talkNames = {
  easy: "พูดและร้องเพลงได้",
  medium: "พูดเป็นประโยคได้ ร้องเพลงลำบาก",
  hard: "พูดได้ทีละไม่กี่คำ",
};
function checkin() {
  const x = db.checks.find((a) => a.date === dayKey());
  modal(
    "เช็กวันนี้",
    `<form id="checkForm"><p>บันทึกหลังออกแรง ประเมินจากความรู้สึกจริง วันนี้แก้ไขได้</p>
 ${input("effort", "ความเหนื่อย 1 (เบา) ถึง 10 (หนักสุด)", x?.effort, 1, 10, 1, true)}
 ${select("talk", "Talk test", [["", "เลือกจากที่ลองพูด"], ...Object.entries(talkNames)], x?.talk || "")}
 ${select(
   "energy",
   "แรงระหว่างวัน",
   [
     ["", "เลือกระดับ"],
     ["ok", "มีแรงพอ"],
     ["low", "แรงตก"],
   ],
   x?.energy || "",
 )}
 ${select(
   "hunger",
   "หลังมื้ออาหาร",
   [
     ["", "เลือกความรู้สึก"],
     ["ok", "อิ่มสบาย"],
     ["hungry", "ยังหิวบ่อย"],
     ["full", "อิ่มแน่น"],
   ],
   x?.hunger || "",
 )}
 ${input("weight", "น้ำหนักวันนี้ (กก.) · ไม่บังคับ", x?.kg, 20, 400)}
 <p>${stopInfo}</p><button class="primary wide">บันทึกวันนี้</button></form>`,
  );
}
function csv() {
  modal(
    "นำเข้าชีพจร",
    `<p>เลือก CSV ของการฝึกครั้งเดียว ประมวลผลในเครื่อง ไม่รับไฟล์ Apple Health ทั้งคลัง</p>
 <p>หัวตาราง <code>time,bpm</code> และแต่ละบรรทัดเป็นเวลา ISO 8601 พร้อมเขตเวลา ตามด้วยจุลภาคและชีพจรจำนวนเต็ม 20–260 เรียงเก่าไปใหม่ ไม่เกิน 6 ชั่วโมง 5,000 แถว และ 1 MB</p>
 <code>YYYY-MM-DDTHH:mm:ss+07:00,BPM</code>
 <label>ไฟล์การฝึก<input id="csvFile" type="file" accept=".csv,text/csv"></label><div id="preview"></div>`,
  );
}
function manual() {
  const now = new Date();
  modal(
    "บันทึกชีพจร",
    `<form id="manualForm">${input("bpm", "BPM ที่วัดได้", "", 20, 260, 1, true)}<label>เวลาที่วัดในเครื่อง<input id="at" type="datetime-local" required value="${dayKey()}T${pad(now.getHours())}:${pad(now.getMinutes())}"></label><button class="primary wide">บันทึก</button></form>`,
  );
}
function profile() {
  const p = db.profile;
  modal(
    "ตั้งค่าการฝึก",
    `<form id="profileForm"><p>กรอกในเครื่องเท่านั้น ข้ามอายุและน้ำหนักได้ ปรับตามความพร้อมจริง</p>
 <label>วันจันทร์ที่เริ่มสัปดาห์แรก<input type="date" id="anchor" min="2000-01-03" max="2199-01-01" required value="${p.anchor}"></label>
 <div class="row">${input("age", "อายุ (ปี)", p.age, 1, 120, 1)}${input("weight", "น้ำหนักเริ่มต้น (กก.)", p.kg, 20, 400)}</div>
 ${toggle("split", "พร้อมฝึก 4 วันตั้งแต่สัปดาห์ 5", p.split)}
 <small>เลือก Upper/Lower เมื่อเคยฝึกสม่ำเสมอ ฟื้นตัวดี และไม่มีอาการเจ็บ หากยังไม่พร้อมใช้ A/B 3 วันต่อไป</small>
 ${toggle("easy", "โหมดเบา · 1 เซ็ตต่อท่า", p.easy)}
 <button class="primary wide">บันทึกแผน</button></form>
 ${btn("data", icon("shield-check") + " ข้อมูลส่วนตัวและสำรองไฟล์", "wide")}
 ${btn("photos", icon("camera") + " ภาพติดตามส่วนตัว", "wide")}
 <p id="offlineState">${ready ? "พร้อมใช้ออฟไลน์ในเบราว์เซอร์นี้" : "ยังไม่ยืนยันการเก็บไฟล์ออฟไลน์ เปิดออนไลน์และรอเครื่องหมายถูก"}</p><details><summary>ติดตั้งและใช้ออฟไลน์</summary><p>iPhone เปิดด้วย Safari แล้วแตะแชร์ → เพิ่มไปยังหน้าจอโฮม บน Mac ใช้ File → Add to Dock เมื่อรองรับ เปิดจากไอคอนครั้งแรกขณะออนไลน์ รอจนขึ้น “ออฟไลน์ได้” ก่อนออกจากเครือข่าย</p><p>แอปที่ติดตั้งอาจใช้ที่เก็บแยกจากแท็บเดิม ย้ายข้อมูลด้วยไฟล์สำรอง เบราว์เซอร์อาจคืนพื้นที่เมื่อเครื่องเต็ม</p></details>`,
  );
}
const passwordField = (name, label) =>
  `<label>${label}<input type="password" autocomplete="off" id="${name}" minlength="10" maxlength="256" required></label>`;
function dataSettings() {
  modal(
    "ข้อมูลของฉัน",
    `<p>ข้อมูลอยู่ใน IndexedDB ของเบราว์เซอร์นี้ ไม่มีระบบซิงก์กับเครื่องอื่น ไม่มีการส่งรูปหรือบันทึกไปยังเซิร์ฟเวอร์</p>
 <p>เว็บในโดเมนเดียวกันใช้พื้นที่จัดเก็บร่วมกัน แนะนำให้ตั้งรหัสผ่านก่อนบันทึกข้อมูลสำคัญ เก็บไฟล์สำรองไว้ในพื้นที่ส่วนตัว</p>
 ${locked() ? btn("lock", icon("lock-keyhole") + " เข้ารหัสแล้ว · ล็อกทันที", "wide") : btn("protect", "ตั้งรหัสเข้ารหัสข้อมูล", "wide")}
 ${btn("export", icon("download") + " ส่งออก " + (locked() ? "ไฟล์เข้ารหัส" : "JSON แบบอ่านได้"), "wide")}
 <p>ไฟล์รวมรูปและประวัติทั้งหมด การนำเข้าจะแทนข้อมูลเดิมหลังยืนยัน และใช้การตั้งค่ารหัสของเครื่องปลายทาง</p>
 <label>นำเข้าไฟล์สำรอง<input id="backup" type="file" accept=".json,application/json"></label>
 ${btn("reset", "ลบข้อมูลทั้งหมด", "danger wide")}`,
  );
}
function resetPrompt() {
  modal(
    "ลบข้อมูลทั้งหมด?",
    `<p>ลบโปรไฟล์ รูป ประวัติ เซ็ตที่กำลังฝึกและการตั้งค่าในแอปนี้บนเครื่องนี้ กู้คืนไม่ได้ ไฟล์ที่คุณส่งออกไว้ต้องลบแยกเอง</p>${btn("doReset", "ยืนยันลบทั้งหมด", "danger wide")}${btn("close", "ยกเลิก", "wide")}`,
  );
}
function photos() {
  modal(
    "ภาพส่วนตัว",
    `<p>เก็บภาพย่อ JPEG ไม่เกิน 12 รูปในเครื่อง รวมอยู่ในไฟล์สำรอง ไม่มีการประเมินไขมันจากภาพ</p>${!locked() ? btn("protect", "แนะนำให้ตั้งรหัสก่อนเพิ่มภาพ", "wide") : ""}
 ${db.photos.length < 12 ? '<label>เลือกภาพ (ไม่เกิน 20 MB)<input id="picture" type="file" accept="image/jpeg,image/png,image/webp,image/heic"></label>' : ""}
 ${db.photos
   .map(
     (x, i) =>
       `<figure><img alt="ภาพติดตามส่วนตัว ${x.date}" src="${x.data}"><figcaption class="row between">${x.date}${btn("removePhoto:" + i, "ลบรูป", "danger")}</figcaption></figure>`,
   )
   .reverse()
   .join("")}`,
  );
}
async function addPhoto(file) {
  if (
    !/^image\/(jpeg|png|webp|heic)$/.test(file.type) ||
    file.size > 20000000 ||
    db.photos.length >= 12
  )
    throw Error();
  const url = URL.createObjectURL(file),
    im = new Image();
  try {
    im.src = url;
    await im.decode();
    if (!$("#picture")) return;
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight));
    canvas.width = Math.max(1, Math.round(scale * im.naturalWidth));
    canvas.height = Math.max(1, Math.round(scale * im.naturalHeight));
    canvas.getContext("2d").drawImage(im, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.78);
    if (data.length > 1800000) throw Error();
    db.photos.push({ data, date: dayKey() });
    await persist();
    photos();
  } finally {
    URL.revokeObjectURL(url);
  }
}
function scan() {
  modal(
    "Squat check",
    `<p>ตั้งกล้องให้นิ่งระดับสะโพก หันข้างให้เห็นตัวเต็มคน ลองย่อช้า ๆ มือเปล่าเมื่อปลอดภัย</p>
 <div class="camera" hidden><video playsinline muted></video><canvas></canvas></div>
 <output id="angle">ยังไม่ได้เปิดกล้อง</output>
 <p>วัดมุมสะโพก–เข่า–ข้อเท้าแบบ 2 มิติเท่านั้น มุมกล้อง แสง และการบังตัวทำให้คลาดเคลื่อนได้ ไม่วินิจฉัยการบาดเจ็บหรือยืนยันว่าท่าปลอดภัย</p>
 ${btn("camera", "เปิดกล้องในเครื่อง", "primary wide", 'id="camButton"')}
 <small>ไม่เก็บหรือส่งเฟรม ปิดกล้องเมื่อออกจากหน้าต่างนี้หรือสลับแอป</small>
 <h3>ตรวจด้วยตัวเอง</h3>${toggle("heels", "เท้าแนบพื้นตลอดท่า", false)}${toggle("knees", "เข่าไปทางเดียวกับปลายเท้า", false)}${toggle("control", "คุมความเร็วและหายใจได้ ไม่เจ็บ", false)}
 ${btn("move:air", "ดูตัวอย่าง Bodyweight Squat", "wide")}`,
  );
}
function planOptions() {
  modal(
    "ปรับความหนัก",
    `<p>ถ้ายังล้าหรือกลับมาฝึกใหม่ ลดเหลือ 1 เซ็ตต่อท่า เหลือแรงอย่างน้อย 3 ครั้ง ถ้าเจ็บหรือไม่สบายให้พัก</p>${btn("level:easy", "เบา · 1 เซ็ต", "wide")}${btn("level:normal", "ตามโปรแกรม · " + dose(w, false).sets + " เซ็ต", "wide")}${btn("checkin", "บันทึกความพร้อม", "wide flat")}`,
  );
}
function previewBackup(incoming) {
  backup = incoming;
  modal(
    "แทนที่ข้อมูลเดิม?",
    `<p>ไฟล์ผ่านการตรวจโครงสร้าง มีเวท ${incoming.log.length} ครั้ง คาร์ดิโอ ${incoming.cardio.length} ครั้ง ชีพจร ${incoming.pulse.length} ค่า และรูป ${incoming.photos.length} รูป</p>
 <p>จะแทนข้อมูลทั้งหมดในเครื่องนี้ ${locked() ? "และเข้ารหัสด้วยรหัสปัจจุบัน" : "โดยยังไม่ได้เข้ารหัส"}</p>${btn("restore", "ยืนยันแทนที่", "primary wide")}${btn("close", "ยกเลิก", "wide")}`,
  );
}
async function download() {
  const a = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(await pack(db))], { type: "application/json" }),
  );
  a.href = url;
  a.download = "athlete-lab-" + dayKey() + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function unlockView() {
  main.innerHTML = `<section class="timer"><h1>Athlete Lab</h1><form id="unlockForm">${passwordField("pass", "รหัสผ่านในเครื่อง")}<button class="primary wide">ปลดล็อก</button></form>${btn("reset", "ลบข้อมูลทั้งหมด", "flat wide")}</section>`;
}
async function collectHR(samples) {
  const all = [...db.pulse, ...samples];
  if (
    all.length > 100000 ||
    new Set(all.map((x) => x.at)).size !== all.length
  ) {
    toast("พบเวลาซ้ำหรือเกิน 100,000 ค่า ไม่มีการแก้ไขข้อมูล");
    return;
  }
  db.pulse = all.sort((a, b) => a.at - b.at);
  await persist();
  close();
  render();
  toast("บันทึกชีพจรแล้ว");
}
async function beginCardio(kind) {
  if (db.active || db.timer) return;
  const now = Date.now();
  db.timer = {
    kind,
    week: w,
    place: db.profile.place,
    start: now,
    elapsed: 0,
    since: now,
  };
  await persist();
  nav(0);
}
const val = (id) => $("#" + id).value,
  number = (id) => (val(id) === "" ? null : Number(val(id)));
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  try {
    switch (e.target.id) {
      case "unlockForm":
        db = await unpack(lockedData, val("pass"), true);
        if (!db.voice.muted && db.voice.name !== studio) voiceList();
        lockedData = null;
        today();
        render();
        break;
      case "protectForm":
        if (val("pass") !== val("pass2")) return toast("รหัสไม่ตรงกัน");
        await protect(val("pass"));
        if ((await persist()) !== false) dataSettings();
        break;
      case "backupPass":
        previewBackup(await unpack(backup, val("pass")));
        break;
      case "profileForm": {
        const anchor = val("anchor");
        if (new Date(anchor + "T12:00").getDay() !== 1)
          return toast("เลือกวันจันทร์เป็นวันเริ่มต้น");
        db.profile = {
          ...db.profile,
          anchor,
          kg: number("weight"),
          age: number("age"),
          split: $("#split").checked,
          easy: $("#easy").checked,
          onboard: true,
        };
        await persist();
        today();
        nav(0);
        break;
      }
      case "setForm":
        await addSet();
        break;
      case "manualForm":
        await collectHR([
          hr.parse({
            at: new Date(val("at")).getTime(),
            bpm: number("bpm"),
            source: "manual",
          }),
        ]);
        break;
      case "checkForm": {
        if (!val("talk") || !val("energy") || !val("hunger"))
          return toast("เลือกระดับการพูด แรง และความหิวให้ครบ");
        const x = {
          date: dayKey(),
          talk: val("talk"),
          effort: number("effort"),
          energy: val("energy"),
          hunger: val("hunger"),
          kg: number("weight"),
        };
        db.checks = db.checks.filter((y) => y.date !== x.date).concat(x);
        if (x.effort >= 8 || x.talk === "hard") db.profile.easy = true;
        await persist();
        close();
        render();
        if (x.effort >= 8 || x.talk === "hard")
          modal(
            "ผ่อนแรงและพัก",
            `<p>พักก่อนถ้ายังหอบ เปิดโหมดเบาสำหรับแผนถัดไปแล้ว ปรับกลับได้เมื่อพร้อม</p><p>${stopInfo}</p>${btn("close", "รับทราบ", "wide")}`,
          );
        else toast("บันทึกแล้ว");
        break;
      }
    }
  } catch {
    toast(
      e.target.id === "manualForm"
        ? "ตรวจเวลาและชีพจร ห้ามเป็นเวลาในอนาคต"
        : "รหัสหรือข้อมูลไม่ถูกต้อง",
    );
  } finally {
    busy = false;
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "frame") {
    const f = e.target,
      up = Number(f.value) >= Number(f.dataset.last || 0);
    stopDemo();
    frame(Number(f.value) / 100, up);

    return;
  }
  const a = db?.active;
  if (a && e.target.closest("#setForm")) {
    a.draft = ["reps", "kg", "rir"].map((id) =>
      /^\d{0,3}(?:\.\d{0,2})?$/.test(val(id)) ? val(id) : "",
    );
    persist();
  }
});
document.addEventListener("change", async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  try {
    if (e.target.id === "csvFile") {
      previewHR = null;
      $("#preview").innerHTML = "";
      if (f.size > 1000000 || !f.name.toLowerCase().endsWith(".csv"))
        throw Error();
      previewHR = parseHR(await f.text());
      if (!$("#preview")) return;
      $("#preview").innerHTML =
        `<p>${previewHR.length} ค่า · ${when(previewHR[0].at)} ถึง ${when(previewHR.at(-1).at)}</p>${btn("importHR", "นำเข้าการฝึกนี้", "wide primary")}`;
    }
    if (e.target.id === "backup") {
      if (f.size > 65000000 || !f.name.toLowerCase().endsWith(".json"))
        throw Error();
      backup = JSON.parse(await f.text());
      if (!$("#backup")) return;
      if (backup?.sealed)
        modal(
          "เปิดไฟล์สำรอง",
          `<form id="backupPass">${passwordField("pass", "รหัสไฟล์สำรอง")}<button class="primary wide">เปิดและตรวจสอบ</button></form>`,
        );
      else previewBackup(await unpack(backup));
    }
    if (e.target.id === "picture") await addPhoto(f);
  } catch {
    toast("ไฟล์ไม่ถูกต้อง เกินขนาด หรือรูปแบบไม่รองรับ");
  } finally {
    e.target.value = "";
  }
});
document.addEventListener("click", async (e) => {
  const button = e.target.closest("button[data-do]");
  if (!button || busy) return;
  const [action, arg] = button.dataset.do.split(":"),
    n = Number(arg),
    a = db?.active,
    t = a || db?.timer;
  if (!db && !["doReset", "reset", "close"].includes(action)) return;
  busy = true;
  try {
    switch (action) {
      case "close":
        close();
        break;
      case "nav":
        nav(n);
        break;
      case "week":
        w = Math.max(1, Math.min(12, w + n));
        render();
        break;
      case "place":
        db.profile.place = arg;
        await persist();
        render();
        break;
      case "gear":
        modal(
          "อุปกรณ์ที่บ้าน",
          `<p>เลือกเฉพาะอุปกรณ์ที่ใช้ได้วันนี้ ไม่เลือกเลยเพื่อฝึกด้วยน้ำหนักตัว</p>${Object.entries(
            equipment,
          )
            .map(([k, label]) =>
              toggle("gear-" + k, label, db.profile.gear.includes(k)),
            )
            .join(
              "",
            )}<p>บาร์โหนต้องยึดแน่นและจับได้เมื่อเท้าแตะพื้น ใช้บาร์เบลที่คุมได้ แผนนี้ไม่ต้องมีแร็กหรือม้านั่ง</p>${btn("saveGear", "ปรับรายการฝึก", "primary wide")}`,
        );
        break;
      case "saveGear":
        db.profile.gear = Object.keys(equipment).filter(
          (k) => $("#gear-" + k).checked,
        );
        await persist();
        close();
        render();
        break;
      case "day":
        d = n;
        render();
        break;
      case "today":
        today();
        render();
        break;
      case "selectWeek":
        w = n;
        render();
        break;
      case "planDay":
        d = n;
        nav(0);
        break;
      case "easy":
        planOptions();
        break;
      case "level":
        db.profile.easy = arg === "easy";
        await persist();
        close();
        render();
        break;
      case "split":
        profile();
        break;
      case "profile":
        profile();
        break;
      case "data":
        dataSettings();
        break;
      case "photos":
        photos();
        break;
      case "removePhoto":
        modal(
          "ลบรูปนี้?",
          btn("deletePhoto:" + n, "ยืนยันลบรูป", "danger wide") +
            btn("photos", "ยกเลิก", "wide"),
        );
        break;
      case "deletePhoto":
        db.photos.splice(n, 1);
        await persist();
        photos();
        break;
      case "protect":
        modal(
          "ตั้งรหัสผ่าน",
          `<form id="protectForm"><p>อย่างน้อย 10 ตัวอักษร ใช้ปลดล็อกทุกครั้งที่เปิดใหม่ รหัสนี้กู้คืนไม่ได้ ไฟล์ส่งออกหลังตั้งรหัสจะเข้ารหัสด้วย</p>${passwordField("pass", "รหัสผ่าน")}${passwordField("pass2", "พิมพ์อีกครั้ง")}<button class="primary wide">เข้ารหัส</button></form>`,
        );
        break;
      case "export":
        await download();
        break;
      case "lock":
        if ((await persist()) !== false) location.reload();
        break;
      case "restore":
        if (backup) {
          try {
            await save(backup);
          } catch {
            warning();
            toast("นำเข้าไม่ได้ ข้อมูลเดิมยังไม่ถูกแทนที่");
            break;
          }
          db = backup;
          backup = null;
          today();
          nav(0);
          toast("นำเข้าข้อมูลแล้ว");
        }
        break;
      case "reset":
        resetPrompt();
        break;
      case "doReset":
        busy = true;
        try {
          await reset();
          resetChannel?.postMessage("cleared");
          location.reload();
        } catch {
          busy = false;
          toast("ลบไม่ได้ โปรดปิดแท็บอื่นแล้วเปิดใหม่");
        }
        break;
      case "start": {
        const date = weekDate(d);
        modal(
          "ก่อนเริ่มฝึก",
          `<h3>${titles[currentKind()]} · Week ${pad(w)}</h3><p>${date === dayKey() ? "" : "กำลังเลือกแผนวันที่ " + short(date) + " แต่จะบันทึกตามเวลาที่ฝึกจริง "}${db.profile.place === "home" ? "ฝึกที่บ้าน · ตรวจพื้นที่และความมั่นคงของอุปกรณ์ก่อนเริ่ม" : "รอบเช้า 06:00–09:00 น. ปิดวันอาทิตย์และวันหยุดราชการ"}</p><p>ใช้น้ำหนักเบาก่อน หายใจออกเมื่อออกแรง ไม่กลั้นหายใจ</p><p>${stopInfo}</p>${btn("begin", "เริ่มวอร์มอัป", "primary wide")}${btn("easy", "ปรับความหนัก", "wide flat")}`,
        );
        break;
      }
      case "begin":
        await start();
        break;
      case "pause":
        if (!t) break;
        if (t.since) {
          t.elapsed = elapsed(t);
          t.since = null;
          stopVoice();
        } else t.since = Date.now();
        await persist();
        render();
        break;
      case "ready":
        if (a?.part === "warm") {
          a.part = "sets";
          changeExercise(a);
          await persist();
          nav(0);
          coach(a.list[0], true);
        }
        break;
      case "moreRest":
        if (a?.restEnd) {
          a.restEnd += 30000;
          await persist();
          tick();
        }
        break;
      case "next":
        await advance();
        break;
      case "skip":
        modal(
          "ข้ามท่านี้?",
          `<p>เก็บเซ็ตที่บันทึกแล้วไว้และไปท่าถัดไป</p>${btn("confirmSkip", "ยืนยันข้าม", "primary wide")}`,
        );
        break;
      case "confirmSkip":
        await advance(true);
        break;
      case "swap": {
        const id = a.list[a.index],
          options = alternatives(id, a.place, a.gear);
        if (count(a)) return toast("มีเซ็ตในท่านี้แล้ว ข้ามไปท่าถัดไปได้");
        modal(
          "ท่าทดแทน",
          options
            .map(
              (alt) =>
                `<h3>${exercises[alt][0]}</h3>${figure(alt, 0)}<p>${exercises[alt][3]}</p>${btn("swapTo:" + alt, "ใช้ท่านี้", "primary wide")}`,
            )
            .join(""),
        );
        break;
      }
      case "swapTo":
        stopVoice();
        a.list[a.index] = arg;
        changeExercise(a);
        await persist();
        nav(0);
        coach(arg, true);
        break;
      case "safety":
        modal(
          "เมื่อมีอาการ",
          `<p>${stopInfo}</p>${btn("finish", "จบการฝึก", "wide")}`,
        );
        break;
      case "finish":
        modal(
          "จบการฝึกตอนนี้?",
          `<p>${a.sets.length ? "บันทึกเฉพาะเซ็ตที่ทำแล้ว" : "ไม่มีเซ็ต จึงจะไม่เพิ่มประวัติ"}</p>${btn("complete", "ยืนยันจบ", "primary wide")}${btn("close", "กลับไปฝึก", "wide")}`,
        );
        break;
      case "complete":
        stopVoice();
        await finish();
        break;
      case "filter":
        libraryFilter = arg;
        render();
        break;
      case "move":
        move(arg);
        break;
      case "demo":
        if (animation) stopDemo();
        else animate();
        break;
      case "scan":
        scan();
        break;
      case "camera":
        startCamera();
        break;
      case "cameraOff":
        stopCamera();
        break;
      case "voice":
        voiceOptions();
        break;
      case "retryTTS":
        refreshVoices();
        if (!voices.length) toast("ยังไม่พบเสียงอังกฤษในเครื่อง ใช้ US Coach ได้");
        break;
      case "testVoice":
        if (val("chosen") === studio)
          playClip(previewCue, number("rate"), toast);
        else
          speak(voices[number("chosen")], number("rate"), script[previewCue]);
        break;
      case "stopVoice":
        stopVoice();
        break;
      case "saveVoice": {
        db.voice = {
          name:
            val("chosen") === studio
              ? studio
              : voices[number("chosen")].voiceURI,
          rate: number("rate"),
          muted: !$("#coachEnabled").checked,
        };
        stopVoice();
        await persist();
        close();
        render();
        break;
      }
      case "speak":
        coach(arg);
        break;
      case "foodTab":
        foodTab = n;
        render();
        break;
      case "menu":
        mealDay = n;
        foodTab = 0;
        render();
        break;
      case "eat":
        db.meals.push({ date: dayKey(), id: n });
        await persist();
        render();
        toast("บันทึก " + food[n][0] + " แล้ว");
        break;
      case "uneat":
        db.meals.splice(n, 1);
        await persist();
        render();
        break;
      case "checkin":
        checkin();
        break;
      case "cardio":
        await beginCardio(arg);
        break;
      case "stopCardio":
        if (!db.timer || elapsed(t) < 1000)
          return toast("จับเวลาอย่างน้อย 1 วินาที");
        db.cardio.push({
          kind: t.kind,
          place: t.place,
          start: t.start,
          elapsed: elapsed(t),
          end: Date.now(),
        });
        db.timer = null;
        await persist();
        nav(4);
        checkin();
        break;
      case "discardTimer":
        modal(
          "ทิ้งเวลาที่จับไว้?",
          btn("confirmDiscard", "ยืนยันยกเลิก", "danger wide"),
        );
        break;
      case "confirmDiscard":
        db.timer = null;
        await persist();
        nav(0);
        break;
      case "manual":
        manual();
        break;
      case "csv":
        csv();
        break;
      case "importHR":
        if (previewHR) await collectHR(previewHR);
        break;
    }
  } catch {
    toast("ทำรายการไม่ได้ กรุณาลองอีกครั้ง");
  } finally {
    busy = false;
  }
});
let resetChannel;
try {
  resetChannel = new BroadcastChannel("pete-athlete-lab-reset");
} catch {
  /* Some privacy modes disable cross-tab messaging. */
}
if (resetChannel)
  resetChannel.onmessage = (e) => {
    if (e.data === "cleared") {
      stopVoice();
      stopCamera();
      location.reload();
    }
  };
function updateConnection() {
  const el = $(".connection");
  if (ready && $("#offlineState"))
    $("#offlineState").textContent = "พร้อมใช้ออฟไลน์ในเบราว์เซอร์นี้";
  if (el)
    el.innerHTML = ready
      ? icon("circle-check") + " ออฟไลน์ได้"
      : navigator.onLine
        ? "ออนไลน์"
        : "ออฟไลน์";
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js", { scope: "./" })
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      ready = true;
      updateConnection();
    })
    .catch(() => {
      ready = false;
      updateConnection();
    });
}
window.addEventListener("online", updateConnection);
window.addEventListener("offline", updateConnection);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopCamera();
  else tick();
});
window.addEventListener("pagehide", stopCamera);
window.addEventListener("pagehide", stopVoice);
setInterval(tick, 300);
async function init() {
  try {
    const data = await open();
    if (data?.sealed) {
      lockedData = data;
      unlockView();
      return;
    }
    db = data ? await unpack(data) : fresh();
    if (!db.voice.muted && db.voice.name !== studio) voiceList();
    today();
    render();
  } catch {
    main.innerHTML =
      "<h1>เปิดข้อมูลไม่ได้</h1><p>ตรวจว่าเบราว์เซอร์อนุญาตให้บันทึกข้อมูล แล้วเปิดใหม่ ข้อมูลเดิมยังไม่ถูกลบ</p>";
  }
}
init();
