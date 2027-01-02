import {summarizePulse,aroundSet,samplesBetween,addCycle,unlockTone,releaseTone,repFeedback} from "./sensors.js";
import {review,nextReview,target,bodyWeights,isAdult,aim,aims,withAim,estimate} from "./bulk.js";
import {healthInfo,mergeHealth,recentDays,average,healthPlot} from "./health.js";
import {mealName,extras,planned,packIds,menusOf,extraOf,mealsLike,thaiCount} from "./food.js";
import {recognize,dishTag,dishFamily,hints} from "./vision-match.js";
import {kcal,mealValue,consumedToday} from "./food.js";
import {categories,views} from "./extra-moves.js";
import {available,swaps,gearOf,sports,sportOf,sportPlan,goalChoices,fourDays} from "./training.js";
import {progressFor,loadType,loadAdvice,loadLabel,weightNote,roundKg,useUnit,unitName,toKg,shown,load} from "./weights.js";
import {scanGuide,tracks} from "./pose.js";
import {reviewReps,tempo} from "./form.js";
import {galleryReady,platePic,cover,shot,example,referenceIds} from "./gallery.js";
import { hasCloud, portal } from "./config.js";
import { selling, coreMoves } from "./plan.js";
import * as account from "./account.js";
import { attach } from "./sync.js";
import { studio, loadCoach, playClip, stopVoice, keepAwake, rankVoice } from "./coach.js";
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
  goals,
  series,
  phases,
  exercises,
  both,
  gym,
  stopInfo,
} from "./training.js";
import { figure, draw } from "./figures.js";
import moves from "../assets/moves/moves.json";
import { drawCard, cardFile, cardSize } from "./share.js";
import { food, slots, adjustment } from "./food.js";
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
  parseHealth,
  hr,
} from "./store.js";
import { startCamera, stopCamera } from "./camera.js";
import { agree, agreed, backedUp, forget, greet, greeted, isKept, keepData, lastBackup, remindLater, reminder } from "./keep.js";
import { hasPack, savePack } from "./pack.js";
import { email, line as lineChat } from "./contact.js";
const $ = (q) => document.querySelector(q),
  main = $("main"),
  dialog = $("dialog");
// build.mjs makes the English page and script from this same source; both share the saved data.
const english = document.documentElement.lang === "en",
  langKey = "athlete-lab-lang";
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
// Weight fields show the chosen unit. The limits stay inside the kilogram limits of the log.
const weightInput = (id, label, kg, min, max, step, req) =>
  input(id, label, shown(kg), Math.ceil(shown(min) * 10) / 10, Math.floor(shown(max) * 10) / 10, step, req);
// A bar typed back in pounds must equal the saved bar, not miss it by a rounding error.
const weightOf = (id, bar) => {
  const kg = toKg(number(id));
  return kg != null && Math.abs(kg - bar) < 0.005 ? bar : kg;
};
let switched; // The exact weight behind a rounded field, so switching back gives the same number.
const unitPicker = () =>
  `<div class="segments" role="group" aria-label="หน่วยน้ำหนัก">${[["kg", "กก."], ["lb", "ปอนด์"]].map(([k, name]) => btn("unit:" + k, name, k === (db.profile.unit || "kg") ? "active" : "", `aria-pressed="${k === (db.profile.unit || "kg")}"`)).join("")}</div>`;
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
  clipUrl = "",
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
  healthSpan = 7,
  previewHealth = null,
  newcomer = false, // Nothing is saved on this device yet: the setup is on screen.
  backup = null;
const current = () =>
  Math.min(
    12,
    Math.max(1, Math.floor(offset(db.profile.anchor, dayKey()) / 7) + 1),
  );
const weekDate = (i = 0, n = w) => shift(db.profile.anchor, (n - 1) * 7 + i);
const weekPlan = (n = w, p = db.profile) => week(n, p);
const starter = () => db.profile.level === "starter";
const doseOf = (a) => dose(a.week, a.easy, a.starter);
const currentKind = () => weekPlan()[d];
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
  account.queue();
  return save(db).catch(() => {
    warning();
    return false;
  });
}
function close() {
  if ($("#rate") || focusMove || $("#startCoach") || scanning) stopVoice();
  stopCamera();releaseTone();
  scanning = null;
  cancelAnimationFrame(animation);
  animation = 0;
  // Unload the clip first, or a late load event looks for controls that are gone.
  const clip = $(".demo video");
  if (clip) {
    clip.onloadeddata = null;
    clip.removeAttribute("src");
    clip.load();
  }
  // A clip still being read when it closes logs a network error if its file is taken away at once.
  if (clipUrl) setTimeout(URL.revokeObjectURL.bind(URL, clipUrl), 5000);
  clipUrl = "";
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
  queueMicrotask(syncLock);
  if (!db) return;
  showUpdate();
  useUnit(db.profile.unit);
  const running = db.active || db.timer;
  document.body.classList.toggle("newcomer", !!newcomer);
  $("#tools").innerHTML =
    `<span class="connection" role="status">${ready ? icon("circle-check") + " ออฟไลน์ได้" : navigator.onLine ? "ออนไลน์" : "ออฟไลน์"}</span>${btn("lang", english ? "TH" : "EN", "square lang", 'aria-label="EN ใช้ภาษาอังกฤษ"')}${ico("voice", db.voice.muted ? "volume-x" : "volume-2", "เสียงโค้ช")}${ico("profile", "user-round", "โปรไฟล์และข้อมูล", "profile")}`;
  $("nav").innerHTML =
    `<div>${tabs.map(([i, label], n) => btn("nav:" + n, icon(i) + `<span>${n === 0 && running ? "กำลังฝึก" : label}</span>`, n === page ? "selected" : "", n === page ? 'aria-current="page"' : "")).join("")}</div>`;
  main.innerHTML =
    (page !== 0 && running
      ? btn(
          "nav:0",
          icon("timer") + ' กลับไปฝึก <span id="elapsed"></span>',
          "return",
        )
      : "") + (newcomer ? setupPage : [home, program, library, nutrition, stats][page])();
  if ($("#goalForm")) showSetup();
  refreshWeight();
  tick();
}
function dayStrip() {
  const plan = weekPlan();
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
const filmed = (id) => moves[id] && !moves[id].still;
const picture = (id, t) =>
  moves[id]
    ? `<img class="pose photo${moves[id].wide ? " wideShot" : ""}" src="./moves/${id}-${t}.webp" alt="" loading="lazy" decoding="async">`
    : figure(id, t);
function moveRow(id, i, detail) {
  const [name, muscle] = exercises[id];
  return btn(
    "move:" + id,
    `<span class="thumb">${picture(id, ["squat", "hinge", "air", "split", "wall", "pullover"].includes(id) || moves[id]?.down ? 0 : 1)}</span><span class="grow"><strong>${name}</strong><small>${detail || muscle}</small></span>${icon("chevron-right")}`,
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
    )}</div>${home ? btn("gear", icon("sliders-horizontal") + " อุปกรณ์", "link") : ""}</div>`;
}
function homeKit() {
  return `<details><summary>อุปกรณ์ที่บ้าน</summary><p>${db.profile.gear.map((k) => equipment[k]).join(" · ") || "ใช้เฉพาะน้ำหนักตัว"} เลือกใช้อุปกรณ์ที่ตรวจแล้วว่ามั่นคงเท่านั้น ไม่ต้องมีม้านั่งหรือแร็ก บาร์โหนสูงเกินให้เลือกท่าอื่นแทน</p>${btn("gear", "จัดอุปกรณ์", "wide")}</details>`;
}
const places = { gym: ["ฟิตเนส", "อุปกรณ์ครบ"], db: ["บ้าน", "มีดัมบ์เบล"], bare: ["บ้าน", "ไม่มีอุปกรณ์"] };
const placeOf = (p) => (p.place === "gym" ? "gym" : p.gear.length ? "db" : "bare");
// The plan starts today unless something has been trained already.
function withSetup(pick) {
  const p = { ...db.profile, onboard: true },
    key = dayKey(),
    goal = pick.get("goal"),
    where = pick.get("spot"),
    days = Number(pick.get("days"));
  Object.assign(p, { goal, bulk: goal === "muscle", cardio: pick.get("cardio"), days, split: days === 4, level: pick.get("level"), unit: pick.get("unit") });
  if (newcomer || where !== placeOf(db.profile)) {
    p.place = where === "gym" ? "gym" : "home";
    if (where !== "gym") p.gear = where === "db" ? ["db"] : [];
  }
  const some = (name) => (pick.get(name) ? Number(pick.get(name)) : null),
    lb = p.unit === "lb",
    weight = some("weight"),
    tall = lb ? (some("feet") || 0) * 30.48 + (some("inches") || 0) * 2.54 : some("height");
  // An untouched weight keeps its exact kilograms.
  if (weight !== shownIn(p.unit, p.kg)) p.kg = weight && (lb ? weight * 0.45359237 : weight);
  p.age = some("age");
  for (const [k, v] of [["height", tall && Math.round(tall * 10) / 10], ["sex", pick.get("sex")]]) if (v) p[k] = v; else delete p[k];
  if (!db.log.length && !db.cardio.length && !db.active && !db.timer) {
    p.first = (new Date(key + "T12:00").getDay() + 6) % 7;
    p.anchor = shift(key, -p.first);
  }
  return p;
}
const shownIn = (unit, kg) => (kg == null ? null : roundKg(unit === "lb" ? kg / 0.45359237 : kg));
function goalPreview(p) {
  const key = dayKey(),
    all = Array.from({ length: 7 }, (_, i) => {
      const n = Math.max(0, offset(p.anchor, key) + i);
      return weekPlan(Math.min(12, Math.floor(n / 7) + 1), p)[n % 7];
    }),
    type = (k) => (series[k] ? 0 : k === "R" ? 2 : 1),
    many = (n) => all.filter((k) => type(k) === n).length;
  return `<b>${newcomer ? "7 วันแรกของคุณ" : "7 วันจากนี้"}</b><ol>${all.map((k, i) => `<li class="${["lift", "walk", "off"][type(k)]}"><i></i><span>${i ? ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."][(new Date(shift(key, i) + "T12:00").getDay() + 6) % 7] : "วันนี้"}</span><span class="sr-only">${titles[k]}</span></li>`).join("")}</ol><small>เวท ${many(0)} วัน · คาร์ดิโอ ${many(1)} วัน · พัก ${many(2)} วัน</small>`;
}
function targetPreview(p) {
  const goal = target(p);
  if (p.age != null && p.age < 18) return "<p>ช่วงที่ยังเติบโต แอปไม่ตั้งเป้าพลังงานให้ กินให้ครบมื้อและคุยกับผู้ปกครองหรือนักกำหนดอาหาร</p>";
  if (!goal?.kcal) return "<p>กรอกน้ำหนัก ส่วนสูง และอายุ เพื่อคำนวณเป้าแคลอรีและโปรตีนต่อวัน เว้นว่างได้</p>";
  return `<b>เป้าต่อวันโดยประมาณ</b><div class="row"><span><strong>${goal.kcal.toLocaleString("en-US")}</strong> kcal</span><span><strong>${goal.protein}</strong> g โปรตีน</span></div>`;
}
const setupSteps = ["เป้าหมายของคุณคืออะไร", "ฝึกที่ไหน กี่วัน", "คาร์ดิโอที่ชอบ", "หน่วยและระดับ"];
function goalForm() {
  const p = db.profile,
    goal = newcomer ? "muscle" : { bulk: "muscle", cut: "lean", keep: "maintain" }[aim(p)],
    unit = p.unit || "kg",
    lb = unit === "lb",
    inches = p.height ? Math.round(p.height / 2.54) : null,
    pick = (name, value, on, html) => `<label><input type="radio" name="${name}" value="${value}" ${on ? "checked" : ""}>${html}</label>`,
    words = (a, b) => `<span><strong>${a}</strong>${b ? `<small>${b}</small>` : ""}</span>`,
    field = (name, label, value, min, max, step = 1) => `<label class="typed"><span class="cap">${label}</span><input type="number" inputmode="${step === 1 ? "numeric" : "decimal"}" name="${name}" min="${min}" max="${max}" step="${step}" value="${value ?? ""}"></label>`,
    page = (n, html) => `<section class="setupStep" data-step="${n}" ${n ? "hidden" : ""}><h2 tabindex="-1">${setupSteps[n]}</h2>${html}</section>`;
  return `<form id="goalForm"><div class="setupTop"><div class="ticks" aria-hidden="true">${setupSteps.map((_, n) => `<i class="${n ? "" : "lit"}"></i>`).join("")}</div><small id="setupCount">ขั้นที่ 1 จาก 4</small>${newcomer ? btn("skipSetup", "ข้าม", "link") : ""}</div>
 ${page(0, `<fieldset class="goals"><legend class="sr-only">เป้าหมาย</legend>${goalChoices.map((k) => pick("goal", k, k === goal, shot(goals[k][2]) + words(goals[k][0], goals[k][1]))).join("")}</fieldset>`)}
 ${page(1, `<fieldset class="spots"><legend>ฝึกที่ไหน</legend>${Object.entries(places).map(([k, [name, note]]) => pick("spot", k, k === placeOf(p), words(name, note))).join("")}</fieldset>
 <fieldset class="spots two"><legend>เวทกี่วันต่อสัปดาห์</legend>${pick("days", 3, !fourDays(12, p), words("3 วัน", "Full Body A/B"))}${pick("days", 4, fourDays(12, p), words("4 วัน", "Upper / Lower"))}</fieldset>
 <div id="goalWeek" aria-live="polite"></div>`)}
 ${page(2, `<fieldset class="list"><legend class="sr-only">คาร์ดิโอ</legend>${Object.entries(sports).map(([k, [, name, plan]]) => pick("cardio", k, k === sportOf(p), words(name, plan[0]))).join("")}</fieldset>`)}
 ${page(3, `<fieldset class="spots two"><legend>หน่วยน้ำหนัก</legend>${pick("unit", "lb", lb, words("lbs", "หน่วยปอนด์"))}${pick("unit", "kg", !lb, words("kg", "กิโลกรัม"))}</fieldset>
 <fieldset class="spots two"><legend>ประสบการณ์</legend>${pick("level", "starter", p.level === "starter", words("Starter", "1–2 เซ็ตต่อท่า"))}${pick("level", "standard", p.level !== "starter", words("Standard", "3 เซ็ตต่อท่า"))}</fieldset>
 <fieldset class="body"><legend>สำหรับคำนวณเป้าอาหาร (ไม่บังคับ)</legend>
 ${field("weight", `น้ำหนัก (<span data-unit>${lb ? "lb" : "kg"}</span>)`, shownIn(unit, p.kg), lb ? 45 : 20, lb ? 880 : 400, 0.01)}
 <div class="tall" data-for="lb" ${lb ? "" : "hidden"}>${field("feet", "ส่วนสูง (ฟุต)", inches && Math.floor(inches / 12), 3, 8)}${field("inches", "นิ้ว", inches && inches % 12, 0, 11)}</div>
 <div class="tall" data-for="kg" ${lb ? "hidden" : ""}>${field("height", "ส่วนสูง (ซม.)", p.height, 100, 250, 0.1)}</div>
 ${field("age", "อายุ", p.age, 1, 120)}
 <label class="typed"><span class="cap">เพศตามสูตรคำนวณ</span><select name="sex">${[["", "ไม่ระบุ"], ["f", "หญิง"], ["m", "ชาย"]].map(([k, name]) => `<option value="${k}" ${k === (p.sex || "") ? "selected" : ""}>${name}</option>`).join("")}</select></label></fieldset>
 <div id="goalTarget" aria-live="polite"></div><small>ค่าประมาณสำหรับผู้ใหญ่ทั่วไป ไม่ใช่คำแนะนำทางการแพทย์ ข้อมูลอยู่ในเครื่องของคุณ</small>`)}
 <div class="setupNav">${btn("setupStep:-1", "ย้อนกลับ", "outline", 'id="setupBack" hidden')}${btn("setupStep:1", "ต่อไป", "primary grow", 'id="setupNext"')}<button class="primary grow" id="setupDone" hidden>${newcomer ? "เริ่มแผนนี้วันนี้" : "ใช้แผนนี้"}</button></div></form>`;
}
function showSetup() {
  const p = withSetup(new FormData($("#goalForm")));
  $("#goalWeek").innerHTML = goalPreview(p);
  $("#goalTarget").innerHTML = targetPreview(p);
}
function setupStep(way) {
  const all = [...document.querySelectorAll(".setupStep")],
    now = all.findIndex((x) => !x.hidden),
    n = Math.max(0, Math.min(all.length - 1, now + way));
  all.forEach((x, i) => (x.hidden = i !== n));
  document.querySelectorAll(".setupTop .ticks i").forEach((x, i) => x.classList.toggle("lit", i <= n));
  $("#setupCount").textContent = `ขั้นที่ ${n + 1} จาก 4`;
  $("#setupBack").hidden = !n;
  $("#setupNext").hidden = n === all.length - 1;
  $("#setupDone").hidden = n < all.length - 1;
  all[n].querySelector("h2").focus({ preventScroll: true });
  (dialog.open ? dialog : $("#scroll")).scrollTo(0, 0);
}
// The same weight and height in the other unit.
function setupUnit(form) {
  const lb = form.unit.value === "lb",
    weight = Number(form.weight.value) || null;
  if (lb) {
    const inches = form.height.value && Math.round(form.height.value / 2.54);
    form.feet.value = inches && Math.floor(inches / 12);
    form.inches.value = inches && inches % 12;
  } else if (form.feet.value) form.height.value = Math.round(form.feet.value * 30.48 + form.inches.value * 2.54);
  form.weight.value = weight ? shownIn(lb ? "lb" : "kg", lb ? weight : weight * 0.45359237) : "";
  form.weight.min = lb ? 45 : 20;
  form.weight.max = lb ? 880 : 400;
  $("[data-unit]").textContent = lb ? "lb" : "kg";
  for (const box of form.querySelectorAll("[data-for]")) box.hidden = (box.dataset.for === "lb") !== lb;
}
const setupPage = () => `<section class="setup">${goalForm()}</section>`;
const tryCard = () =>
  `<button type="button" data-do="try" class="tryCard"><img src="./welcome.webp" alt=""><span><strong>ให้กล้องนับแทนคุณ</strong><small>ลองสควอต 5 ครั้ง<br>ภาพไม่ออกจากเครื่อง</small><em>${icon("scan-line")} ลองกล้อง</em></span></button>`;
function home() {
  if (db.active) return workout(db.active);
  if (db.timer) return conditioning(db.timer);
  if (summary) return summaryPage(summary);
  const k = currentKind(),
    list = sessionList(k, db.profile.place, db.profile.gear),
    plan = dose(w, db.profile.easy, starter()),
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
      x.kind!=="Q" && x.sets.length &&
      offset(weekDate(), dateAt(x.end)) >= 0 &&
      offset(weekDate(), dateAt(x.end)) < 7,
  ).length;
  const target = weekPlan().filter((x) => series[x]).length;
  return (
    dayStrip() +
    locationSelector() +
    `<div class="dashboard"><div class="feature"><section class="hero">
 ${cover(k,db.profile.place,w)==="drive"?'<img src="./drive.webp" alt="" fetchpriority="high">':shot(cover(k,db.profile.place,w),"cover")}
 <div class="heroContent"><div class="session"><i></i>${selected} · ${list ? "เวทเทรนนิ่ง" : isRest ? "ฟื้นฟู" : "คาร์ดิโอ"}</div>
 <h1 class="${line1.length > 4 ? "long" : ""}">${line1}<br>${line2}</h1>
 <div class="meta">${list ? icon("clock-3") + " ~" + mins + " นาที " + icon("dumbbell") + " " + list.length + " ท่า" : isRest ? "พักเต็มวัน" : icon("clock-3") + [" 10–15 นาที", " 15–20 นาที", " 16–24 นาที"][phase]}</div>
 </div><div class="heroBottom">${btn(list ? "start" : isRest ? "checkin" : "cardio:" + k, icon(isRest ? "activity" : "play") + (list ? "เริ่มฝึก" : isRest ? "เช็กความพร้อม" : "เริ่มจับเวลา") + icon("arrow-right"), "primary launch")}</div>
 </section>
 ${backupCard()}
 <div class="progressLine"><div class="row between"><span>เฟส 0${phase + 1} &nbsp; / &nbsp; ${phases[phase][1]}</span>${btn("nav:1", "ดูแผน " + icon("arrow-up-right"), "link")}</div><div class="ticks" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i class="${i < w ? "lit" : ""}"></i>`).join("")}</div><small>สัปดาห์ที่ ${w} จาก 12 &nbsp; · &nbsp; ฝึกเวทแล้ว ${n} / ${target} ครั้ง</small></div>
 ${!db.profile.onboard ? btn("goal", icon("sliders-horizontal") + " เลือกเป้าหมาย แล้วจัดแผนให้ตรงกับคุณ " + icon("chevron-right"), "flat wide") : ""}
 </div>
 ${tryCard()}
 <section class="lineup">${section(list ? "รายการฝึก" : isRest ? "วันพัก" : "ฝึกความอึด", list ? btn("easy", db.profile.easy ? "โหมดเบา" : "ปรับความหนัก", "link") : "")}
 ${list ? `<div class="row subdued">${icon("timer")} วอร์มอัป 5 นาที <span>•</span> ${plan.sets * 5} เซ็ต <span>•</span> คูลดาวน์ 5 นาที</div>` + list.map((id, i) => moveRow(id, i, plan.sets + " เซ็ต × " + plan.reps + " ครั้ง" + (both(id) ? " / ข้าง" : ""))).join("") + `<p>พัก ${plan.rest} วินาทีต่อเซ็ต · หยุดเมื่อยังทำไหวอีก ${plan.rir} ครั้ง (RIR ${plan.rir})</p>` : isRest ? `<p>พักจากเวท เดินสบาย ๆ ถ้าร่างกายพร้อม กินให้ครบและนอนให้พอ</p>` + btn("cardio:W", "เดินเบา ๆ", "wide") : conditioningTips(k, w)}
 ${db.profile.place === "home" ? homeKit() : gym}
 </section></div>`
  );
}
function backupCard() {
  const n = reminder(db);
  return !n ? "" : `<div class="backupCard"><b>มีการฝึก ${n} ครั้งที่ยังไม่ได้สำรอง</b><p>ประวัติอยู่ในเครื่องนี้เท่านั้น ถ้าเบราว์เซอร์ถูกล้างหรือเครื่องหาย ประวัติจะหายด้วย</p><div class="row">${btn("export", icon("download") + " สำรองไฟล์", "outline grow")}${btn("later", "เตือนอีก 7 วัน", "flat")}</div></div>`;
}
// The app lives at /app and /app-th. A plain file server needs the full name.
const pageOf = (lang) => "./app" + (lang === "th" ? "-th" : "") + (location.pathname.endsWith(".html") ? ".html" : "");
const doctorNote = () =>
  agreed() ? "" : `<div class="doctorNote"><b>อ่านก่อนฝึกครั้งแรก</b><p>แอปนี้ให้ความรู้ทั่วไป ไม่ใช่คำแนะนำทางการแพทย์ ปรึกษาแพทย์ก่อน ถ้ามีโรคหัวใจ ความดันสูง อาการบาดเจ็บ กำลังตั้งครรภ์ หรือไม่ได้ออกกำลังกายมานาน กล้องนับครั้งได้แต่ไม่ยืนยันว่าท่าถูกต้อง</p><a href="./terms.html" target="_blank" rel="noopener">อ่านเงื่อนไขและความปลอดภัย</a></div>`;
const onDevice = "ประมวลผลในเครื่อง 100% ภาพและวิดีโอไม่ออกจากเครื่องของคุณ";
const beginLabel = () => (agreed() ? "เริ่มวอร์มอัป" : "อ่านแล้ว รับทราบ · เริ่มวอร์มอัป");
function program() {
  const four = fourDays(w, db.profile);
  return (
    headline(
      "Training plan",
      db.profile.place === "home"
        ? "12 สัปดาห์ · ที่บ้าน ปรับเวลาได้ตามสะดวก"
        : "12 สัปดาห์ · ที่ฟิตเนส",
    ) +
    `<div class="columns"><section>
 ${section("เลือกสัปดาห์", btn("profile", "ตั้งค่า " + icon("settings-2"), "link"))}
 ${phases
   .map(
     ([name, th, lift], p) =>
       `<div class="phase"><h3>0${p + 1} / ${name} · ${th}</h3><p>${lift} · ${sports[sportOf(db.profile)][2][p]}</p><div class="grid4">${Array.from(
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
 <section>${section("Week " + pad(w), btn("split", four ? "Upper / Lower" : "Full Body A/B", "link"))}
 <p>${four ? "แบ่งบนและล่าง 4 วัน" : "สลับ A/B 3 วัน"} · เลือกวันเพื่อดูรายละเอียด</p>
 ${weekPlan()
   .map((k, i) =>
     btn(
       "planDay:" + i,
       `<span class="dayName">${short(weekDate(i))}</span><b class="grow">${titles[k]}</b><small>${series[k] ? "เวท" : k === "R" ? "หยุด" : "คาร์ดิโอ"}</small>${icon("chevron-right")}`,
       "planrow",
     ),
   )
   .join("")}
 ${db.profile.place === "home" ? homeKit() : gym}<p>${stopInfo}</p></section></div>`
  );
}
const kinds = { all: "ทั้งหมด", db: "ดัมบ์เบล", body: "น้ำหนักตัว", bar: "บาร์เบล" };
function swapList(kind = "all") {
  const a = db.active,
    id = a.list[a.index],
    options = swaps(id, a.place, a.gear).filter((k) => !a.list.includes(k)),
    shownNow = options.filter((k) => kind === "all" || gearOf(k) === kind);
  modal(
    "เปลี่ยนท่า",
    `<p>แทน ${exercises[id][0]} · ${exercises[id][1]}</p><div class="categoryList swapKinds" role="group" aria-label="อุปกรณ์ที่มี">${Object.entries(kinds).map(([k, name]) => btn("swap:" + k, `${name} <small>${k === "all" ? options.length : options.filter((x) => gearOf(x) === k).length}</small>`, k === kind ? "active" : "", `aria-pressed="${k === kind}"`)).join("")}</div>
 <div class="swapList">${shownNow.map((k) => btn("swapTo:" + k, `<span class="thumb">${picture(k, moves[k]?.down ? 0 : 1)}</span><span class="grow"><strong>${exercises[k][0]}</strong><small>${exercises[k][1]} / ${exercises[k][2]}</small></span>${icon("refresh-cw")}`, "move")).join("") || "<p>ไม่มีท่าที่ใช้อุปกรณ์นี้ในกลุ่มกล้ามเนื้อเดียวกัน ลองเลือกอุปกรณ์อื่น</p>"}</div>`,
  );
}
async function start(solo) {
  const kind = solo?"Q":currentKind(),
    { place, gear } = db.profile;
  if(db.active||db.timer||(solo?!available(solo,place,gear):!series[kind]))return;
  if ($("#startCoach")) {
    db.voice.muted=!$("#startCoach").checked;
    if(!db.voice.muted&&!db.voice.name)db.voice.name=studio;
    db.voice.awake=$("#startAwake").checked;
  }
  agree();
  keepData();
  const now = Date.now();
  db.active = {
    kind,
    place,
    gear: [...gear],
    week: w,
    easy: db.profile.easy,
    ...(starter() ? { starter: true } : {}),
    start: now,
    since: now,
    elapsed: 0,
    part: "warm",
    phaseAt: 0,
    index: 0,
    list: solo?[solo]:sessionList(kind, place, gear),
    sets: [],
    draft: ["", "", ""],
    restEnd: null,
  };
  close();
  coach("warm", true);
  syncLock();
  await persist();
  nav(0);
}
const count = (a) => a.sets.filter((x) => x.index === a.index).length;
function syncLock(){
 return keepAwake(db?.voice.awake && (db.active||db.timer)?.since);
}
function smallTime(time){
 const d=new Date(time);
 return [d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join(":");
}
function setMeasurement(s){
 if(!s.form)return "";
 const m=s.form;
 return `<small class="accent">กล้องนับ ${m.cycles} รอบ · เฉลี่ย ${(m.seconds/m.cycles).toFixed(1)} วินาที/รอบ · มุม${scanGuide[tracks[s.id]]?.[0]||"ข้อ"} ${m.minAngle}–${m.maxAngle}°</small>`;
}
function sessionMeasures(a){
 const samples=samplesBetween(db.pulse,a.start,a.end??Date.now());
 if(!samples.length)return '<small>ไม่มีค่าชีพจรในช่วงฝึกนี้</small>';
 const info=summarizePulse(samples);
 const rows=(a.sets||[]).map((s,i,all)=>{
   if(!s.at)return "";
   const {saved,later}=aroundSet(samples,s.at,all[i+1]?.at);
   const tag=v=>v?`<b>${v.bpm} BPM</b><small>${v.source} · ${smallTime(v.at)}</small>`:"—";
   return `<div class="pulsePair"><small>${i+1} · ${exercises[s.id][0]} · บันทึก ${smallTime(s.at)}</small>
   <div><span>ตอนบันทึก</span>${tag(saved)}</div><div><span>หลัง ~1 นาที</span>${tag(later)}</div></div>`
 }).join("");
 return `<div class="sampleSummary"><b>${icon("heart-pulse")} ${info.n} ค่า · เฉลี่ย ${info.avg} BPM</b>
 <small>ต่ำสุด ${info.min} · สูงสุด ${info.max} BPM · เฉพาะเวลาระหว่างเริ่มและจบ รวมช่วงหยุดชั่วคราว</small>
 ${samples.length===1?`<small>${samples[0].source} · ${sampleTime(samples[0].at)}</small>`:""}
 ${rows?`<details><summary>เทียบกับเวลาบันทึกเซ็ต</summary><small>ใช้ค่าล่าสุดไม่เกิน 30 วินาทีก่อนกดบันทึก และค่าใกล้ 60 วินาทีที่สุดในช่วง 50–70 วินาทีหลังบันทึก ก่อนบันทึกเซ็ตใหม่ ขีดคือไม่มีข้อมูล ไม่ใช้ตัดสินว่าฟื้นตัวแล้ว</small>${rows}</details>`:""}</div>`;
}

function activeHead(a) {
  return `<div class="row between live"><div><strong>${titles[a.kind]} <small class="venue">${locations[a.place] || ""}</small></strong> <span id="elapsed"></span></div><div class="row">${btn("mute", icon(db.voice.muted ? "volume-x" : "volume-2") + "โค้ช", "compact coachToggle", `aria-pressed="${!db.voice.muted}"`)}${btn("pause", icon(a.since ? "pause" : "play") + (a.since ? "พัก" : "ฝึกต่อ"), "compact")}</div></div>
  ${db.voice.awake && a.since ? '<small id="wakeState"></small>':""}`;
}
function workout(a) {
  const plan = doseOf(a),
    i = a.index,
    id = a.list[i],
    warm = a.part === "warm",
    sets = a.part === "sets",
    rest = a.restEnd !== null;
  const next = count(a) < plan.sets ? id : a.list[i + 1];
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
 ${btn(warm ? "ready" : "complete", "ข้าม" + (warm ? "วอร์มอัป" : "คูลดาวน์"), "flat wide")}</section>
 <section>${section(warm ? "รายการฝึก" : "เซ็ตที่บันทึก")}${warm ? a.list.map((k, j) => moveRow(k, j)).join("") : logDetails(a)}<p>${stopInfo}</p></section></div>` +
      foot +
      dock(btn(warm ? "ready" : "complete", warm ? "เริ่มเซ็ตแรก" : "บันทึกและจบ", "primary wide"))
    );
  if (rest)
    return (
      bar +
      `<section class="timer"><h1>Rest</h1><div id="partTime" class="bigtime"></div>
 <p>บันทึกแล้ว ${a.sets.length} เซ็ต · ถัดไป</p><h2>${next ? exercises[next][0] : "Cool down"}</h2>
 ${next ? picture(next, 0) : ""}${setMeasurement(a.sets.at(-1))}${setReview&&setReview.at===a.sets.at(-1).at?reviewList(setReview.lines):""}${btn("editSet:"+(a.sets.length-1),"ตรวจเซ็ตล่าสุด · "+a.sets.at(-1).reps+" ครั้ง / RIR "+(a.sets.at(-1).rir??"—"),"flat wide")}
 <div class="restCoach"><b id="breathCue" aria-hidden="true"></b><small>เข้าสบาย ๆ 4 วินาที ออกยาว 6 วินาที ไม่กลั้น ถ้าอึดอัดให้กลับไปหายใจตามปกติ</small>
 <h3>Talk test · ลองพูดประโยคยาว ๆ</h3>
 ${Object.entries(talkNames).map(([k, name]) => btn("restTalk:" + k, name, "wide outline")).join("")}
 <small>${stopInfo}</small></div></section>` +
      foot +
      dock(`<div class="row">${btn("moreRest", "+ 30 วินาที", "grow")}${btn("next", "ข้ามเวลาพัก " + icon("skip-forward"), "primary grow")}</div>`)
    );
  const [name, muscle, , , , inhale, exhale] = exercises[id];
  return (
    bar +
    `<div class="columns workout"><section class="movement">
 <span class="kicker">ท่า ${i + 1} / ${a.list.length} &nbsp; · &nbsp; ${muscle}</span><h1>${name}</h1>
 <div class="actionPair">${btn("move:" + id, picture(id, 0) + picture(id, 1) + "<span>" + icon("play") + " ดูท่าและตัวเลือก</span>", "compare")}
 ${tracks[id]?btn("scan:"+id,icon("scan-line")+"<span>สแกน<br>นับครั้ง</span>","scanSet"):""}</div>
 <p>เข้าเมื่อ${inhale} · ออกเมื่อ${exhale} · ไม่กลั้นหายใจ</p>
 </section><section>
 ${section("เซ็ต " + (count(a) + 1) + " / " + plan.sets, btn("speak:" + id, icon(db.voice.muted ? "volume-x" : "volume-2") + " ฟังโค้ช", "link"))}
 <p>เป้า ${plan.reps} ครั้ง${both(id) ? " ต่อข้าง · ทำครบทั้งสองข้างแล้วบันทึกครั้งเดียว" : ""} · เหลือแรง ${plan.rir} ครั้ง</p>
 <form id="setForm"><div class="steppers">${stepper("reps", "ครั้ง", a.draft[0], 1, 999, 1)}${loadType(id) === "body" ? `<input type="hidden" id="kg" value="0">` : stepper("kg", unitName(), a.draft[1], 0, shown(500), 0.01)}${stepper("rir", "RIR", a.draft[2], 0, 10, 1)}</div>
 <small>RIR คือจำนวนครั้งที่ยังทำต่อได้ด้วยฟอร์มที่ดี</small>
 ${toggle("flag","แจ้งว่าเจ็บหรือฟอร์มหลุด",!!a.flag)}</form>
 ${!tracks[id]?"<small>ท่านี้นับเอง · ดูจังหวะในภาพเคลื่อนไหว</small>":""}
 ${weightBlock(id,a.week,a.easy,true)}
 <div class="row between">${btn("swap", "เปลี่ยนท่า", "flat")}${btn("skip", "ข้ามท่านี้ " + icon("skip-forward"), "flat")}</div>
 ${a.sets
   .filter((s) => s.index === i)
   .map((s) => `<small>${s.reps} ครั้ง × ${load(s.kg)} · RIR ${s.rir??"—"}</small>`)
   .join("")}
 </section></div>` +
    foot +
    dock(`<button class="primary wide" form="setForm">${icon("check")} บันทึกเซ็ต ${count(a) + 1} / ${plan.sets}</button>`)
  );
}
// The main action stays under the thumb while the rest of the page scrolls.
const dock = (html) => `<div class="dock">${html}</div>`;
const stepper = (id, label, value, min, max, step) =>
  `<div class="stepper"><label for="${id}">${label}</label>${ico("step:" + id + ":-1", "minus", "ลด " + label)}<input type="number" inputmode="${step === 1 ? "numeric" : "decimal"}" id="${id}" min="${min}" max="${max}" step="${step}" value="${esc(value)}" required>${ico("step:" + id + ":1", "plus", "เพิ่ม " + label)}</div>`;
// The last set of this move, else its target. Weight without a history starts at the lightest usual step.
function prefill(a) {
  const id = a.list[a.index],
    plan = doseOf(a),
    [low, high] = plan.reps.split("–").map(Number),
    here = a.sets.filter((x) => x.index === a.index).at(-1),
    before = db.log.flatMap((x) => x.sets).filter((x) => x.id === id).at(-1),
    last = here || before,
    light = { body: 0, bar: db.profile.barMass || usual(45, 20) }[loadType(id)] ?? usual(5, 2.5);
  return [
    String(here ? here.reps : before && before.reps >= low && before.reps <= high ? before.reps : low),
    String(shown(last?.kg || light)),
    String(plan.rir),
  ];
}
function changeExercise(a) {
  pendingReview=null;
  delete a.measurement;delete a.formOK;delete a.flag;
  a.draft = prefill(a);
}
async function advance(skip = false, automatic = false) {
  const a = db.active;
  if (!a || !a.since || a.part !== "sets") return;
  const last = a.index, wasRest = a.restEnd!==null;
  a.restEnd = a.warnedAt = null;
  delete a.measurement;delete a.formOK;delete a.flag;
  if (skip || count(a) >= doseOf(a).sets) {
    if (a.index===a.list.length-1) {
      a.part = "cool";
      a.phaseAt = elapsed(a);
    } else {
      a.index++;
      changeExercise(a);
    }
  }
  const id=a.list[a.index];
  const clips=a.part==="cool"?(skip?["cool"]:["done","cool"]):[
    ...(wasRest&&!skip?["go"]:[]),
    ...(last!==a.index?["next_"+id]:[]),id
  ];
  if(!automatic)nav(0);
  else if(page===0)render();
  coach(clips,true);
  await persist();
}
async function addSet(scanned=false) {
  const a = db.active;
  if (!a || !a.since || a.part !== "sets" || a.restEnd !== null) return;
  const [reps, rir] = ["reps", "rir"].map((x) => Number($("#" + x).value));
  const kg = weightOf("kg", db.profile.barMass) ?? 0;
  stopVoice();
  const id=a.list[a.index];
  if(!validWeight(id,kg))return toast("กรุณาตรวจน้ำหนัก");
  const form=a.measurement,flagged=!!$("#flag")?.checked;
  a.sets.push({id,index:a.index,reps,kg,rir:scanned?null:rir,checked:!scanned&&!flagged,...(flagged?{flag:true}:{}),counted:scanned||!!form||!!pendingReview,
     at:Date.now(),...(form?{form}:{}),...(loadType(id)==="bar"&&db.profile.barMass?{bar:db.profile.barMass}:{})});
  setReview=pendingReview?{at:a.sets.at(-1).at,lines:pendingReview}:null;
  pendingReview=null;
  delete a.measurement;delete a.formOK;delete a.flag;
  a.draft = prefill(a);
  const plan = doseOf(a);
  if (a.index===a.list.length-1 && count(a) >= plan.sets) await advance();
  else {
    a.restEnd = elapsed(a) + plan.rest * 1000;
    a.warnedAt=null;
    const remaining=plan.sets-count(a);
    coach(["rest"+plan.rest,remaining>0?(remaining===1?"same":"again"):"next_"+a.list[a.index+1]],true);
    await persist();
    nav(0);
  }
  if (flagged) modal("หยุดดูก่อน", `<p>${stopInfo}</p><p>ถ้าแค่ฟอร์มหลุด ลดน้ำหนักหรือเปลี่ยนท่าในเซ็ตถัดไป</p>${btn("close", "ฝึกต่อ", "primary wide")}${btn("finish", "จบการฝึก", "wide")}`);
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
  if ($("#breathCue")) $("#breathCue").textContent = Math.floor(t / 1000) % 10 < 4 ? "หายใจเข้า" : "ผ่อนลมออก";
  if (busy || !a.since || a.restEnd==null || document.hidden) return;
  if(left<=0){
    void advance(false,true);
    return;
  }
  if(left<=10000 && a.warnedAt!==a.restEnd){
    a.warnedAt=a.restEnd;
    if(left>8800)coach("ten",true);
    void persist();
  }
}
async function finish() {
  const a = db.active;
  if (!a) return;
  const { kind, week, easy, start, list, sets, place, gear } = a;
  summary = {
    kind,
    week,
    easy,
    ...(a.starter ? { starter: true } : {}),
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
          : `<div class="logged"><b>${exercises[id][0]}</b>${sets.map((s) => `<small>${s.reps} ครั้ง · ${loadType(id)==="bar"&&!s.bar?load(s.kg)+" รวมบาร์":weightNote(id,s.kg,s.bar)} · RIR ${s.rir??"—"}${s.counted?" • สแกน":""}${s.flag?" • แจ้งว่าเจ็บหรือฟอร์มหลุด":""}</small>${setMeasurement(s)}${a===db.active?btn("editSet:"+a.sets.indexOf(s),"แก้เซ็ต","flat"):""}`).join("")}</div>`;
      })
      .join("") || "<p>ยังไม่มีเซ็ต จึงไม่นับเป็นครั้งฝึก</p>"
  );
}
const shareButton = (a, look = "wide") => (a.sets?.length ? btn("card:" + a.end, icon("upload") + " ทำภาพสรุปไว้แชร์", look) : "");
let sharing = null;
async function shareCard(end) {
  const a = db.log.find((x) => x.end === end);
  if (!a) return;
  modal("ภาพสรุปการฝึก", `<div class="shareCard"><canvas width="${cardSize[0]}" height="${cardSize[1]}" role="img"></canvas><p>หนึ่งขีดคือหนึ่งครั้งที่บันทึก สีเขียวคือครั้งที่กล้องช่วยนับ</p><div id="shareActions"></div><small>ไม่มีน้ำหนักที่ยก ชีพจร หรือสถานที่ในภาพ ภาพสร้างในเครื่อง ยังไม่ส่งไปไหนจนกว่าคุณจะแชร์เอง</small></div>`);
  const canvas = $(".shareCard canvas");
  try {
    const card = await drawCard(canvas, a, { date: short(dayKey(new Date(a.end))), time: clock(a.elapsed) });
    canvas.setAttribute("aria-label", `${card.title} ${card.sets} เซ็ต ${card.reps} ครั้ง`);
    const file = await cardFile(canvas, "athlete-lab-" + dayKey(new Date(a.end)) + ".png");
    if (!canvas.isConnected) return;
    sharing = file;
    const can = !!navigator.canShare?.({ files: [file] });
    $("#shareActions").innerHTML = (can ? btn("cardShare", icon("upload") + " แชร์ภาพ", "primary wide") : "") + btn("cardSave", icon("download") + " บันทึกภาพ", (can ? "" : "primary ") + "wide");
  } catch {
    toast("สร้างภาพไม่ได้ ลองปิดแล้วเปิดใหม่");
  }
}
function summaryPage(a) {
  return (
    headline(
      "Session recap",
      titles[a.kind] + " · " + locations[a.place] + " · " + when(a.end),
    ) +
    `<div class="columns"><section><div class="bigtime">${clock(a.elapsed)}</div><h2>${a.sets.length} เซ็ต · ${sum(a.sets, (x) => x.reps)} ครั้งตามบันทึก</h2><p>ท่าสองข้างนับจำนวนครั้งต่อข้างเพียงครั้งเดียว</p>${shareButton(a, "wide outline")}${backupCard()}${sessionMeasures(a)}${btn("checkin", "บันทึกความเหนื่อย", "primary wide")}${btn("nav:0", "กลับหน้าหลัก", "wide flat")}</section><section>${logDetails(a)}</section></div>`
  );
}
const drift = ["cat", "needle", "hipRock", "ankle", "bird"];
function conditioningTips(k, n) {
  const where = k !== "W" ? "" : db.profile.place === "home" ? "เดินบนพื้นราบในบริเวณปลอดภัย ถ้าอยู่ในห้องให้เดินอยู่กับที่ ระดับที่ยังพูดเป็นประโยคได้" : "เดินบนพื้นเรียบหรือลู่วิ่ง คุมความเร็วให้ยังพูดเป็นประโยคได้",
    ease = { M: "เข้าและออกจากท่าช้า ๆ ไม่เด้งและไม่ฝืนช่วงที่เจ็บ", Y: "เริ่มและจบด้วยปั่นเบา 5 นาที ถ้าพูดได้แค่คำสั้น ๆ ให้ลดแรงต้านหรือพัก" }[k] || "เริ่มและจบด้วยเดินช้า 5 นาที ไม่ทดสอบสปรินต์เต็มแรง ถ้าพูดได้แค่คำสั้น ๆ ให้ลดความเร็วหรือพัก";
  return `<p>${sportPlan[k][stage(n)]}</p>${where ? `<p>${where}</p>` : ""}${k === "M" && !db.timer ? drift.map((id, i) => moveRow(id, i)).join("") : ""}<p>${ease}</p><p>${stopInfo}</p>`;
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
 const types=[
 ["all","ทั้งหมด","upper"],["scan","นับอัตโนมัติ","squat"],["upper","ช่วงบน","upper"],["lower","ช่วงล่าง","squat"],["push","ท่าดัน","press"],["pull","ท่าดึง","pull"],["core","แกนกลาง","core"],["mobility","เคลื่อนไหว","mobility"],...(sportOf(db.profile)==="ball"?[["court","บาส","basketball"]]:[]),["body","น้ำหนักตัว","walk"],["home","ที่บ้าน","home"],["bar","บาร์เบล","home"]];
 const pick=types.find(([key])=>libraryFilter===key)||types[0];
 const items=Object.keys(exercises).filter(id=>{
 switch(pick[0]){
  case "all":return true;
  case "scan":return !!tracks[id];
  case "home":return available(id,"home",db.profile.gear);
  case "bar":return loadType(id)==="bar";
  case "body":return ["น้ำหนักตัว","ผนังมั่นคง"].includes(exercises[id][2]);
  case "upper":return [...categories.push,...categories.pull].includes(id);
  default:return categories[pick[0]]?.includes(id)
 }});
 return `<div class="banner">${shot(pick[2])}<div><div class="kicker">${items.length} MOVES &nbsp; / &nbsp; ${pick[1]}</div><h1>Exercise lab</h1>${btn("scan",icon("scan-line")+" สแกนนับครั้ง","primary")}</div></div>
 <div class="row between wraprow photoTools">${btn("image:sport",icon("camera")+" เทียบท่าจากรูป","flat")}${btn("showRef:squat","AI Form Guide "+icon("arrow-up-right"),"link")}</div>
 <div class="categoryList" role="group" aria-label="กรองท่า">${types.map(([key,name])=>btn("filter:"+key,name,libraryFilter===key?"active":"","aria-pressed="+(libraryFilter===key))).join("")}</div>
 <label class="findMove">ค้นหาจากชื่อ กล้ามเนื้อ หรืออุปกรณ์<input type="search" id="find" autocomplete="off" placeholder="เช่น ก้น, Row, ดัมบ์เบล"></label>
 <small>สัญลักษณ์ ${icon("scan-line")} ใช้กล้องนับได้ · เลือกท่าเพื่อดูเทคนิคหรือฝึกแยก</small>
 <div class="catalog">${items.map((id,i)=>moveRow(id,i,exercises[id][1]+" / "+exercises[id][2]+(tracks[id]?" "+icon("scan-line"):""))).join("")}</div>
 <p id="emptySearch" hidden>ไม่พบในหมวดนี้ ลองเปลี่ยนคำค้นหรือเลือกทั้งหมด</p>${db.profile.place==="home"?homeKit():gym}`
}
function showRef(key){
 const ex=example(key);if(!ex)return;
 modal("AI Form Guide / "+ex.name,`
  <div class="refPhoto">${shot(key)}${ex.box}</div>
  <div class="row refStrip">${Object.keys(referenceIds).filter(k=>k!=="basketball"||sportOf(db.profile)==="ball").map(k=>btn("showRef:"+k,shot(k)+(example(k)?.name||""),k===key?"selected":"")).join("")}</div>
  <h3>${ex.angle} · ${ex.equipment}</h3>
  <p>${ex.feet}${ex.box?" · กรอบสีเขียวคือบริเวณที่ระบบเลือกบนภาพตัวอย่าง":" · งดแสดงกรอบที่ไม่แน่ชัด"}</p>
  <small>ภาพตัวอย่างช่วยเลือกมุมกล้อง กรอบไม่ยืนยันฟอร์ม ตอนฝึกให้ดูภาพเคลื่อนไหวและคำแนะนำด้านล่าง</small><small>${onDevice}</small>
  ${btn("move:"+referenceIds[key],"เปิดท่าฝึกที่เกี่ยวข้อง · "+exercises[referenceIds[key]][0],"wide primary")}`)
}
function move(id) {
  const [name, muscle, equip, tech, error, inhale, exhale, , fallback] =
    exercises[id];
  const { place, gear } = db.active || db.profile;
  const alt = alternatives(id, place, gear)[0] || fallback;
  modal(
    name,
    `<b class="accent">${muscle}</b><p>${equip}${moves[id] ? "" : views.top.includes(id) ? " · ภาพมองจากด้านบน" : views.front.includes(id) ? " · ภาพด้านหน้า" : " · ภาพด้านข้าง"}</p>
 <div class="demo${moves[id] ? (moves[id].wide ? " filmed wideShot" : " filmed") : ""}">${moves[id]?.still ? `<div class="pair" role="img" aria-label="ภาพสาธิตท่า ${name}">${picture(id, 0)}${picture(id, 1)}</div>` : filmed(id) ? `<video muted playsinline loop disablepictureinpicture poster="./moves/${id}-${moves[id].down ? 1 : 0}.webp" aria-label="คลิปสาธิตท่า ${name}"></video>` : figure(id, 0)}<output id="breath"></output></div>
 <div class="row"><button id="playDemo" aria-label="เล่นหรือหยุดภาพ" data-do="demo" class="square">${icon("play")}</button><input type="range" id="frame" aria-label="จังหวะท่า" min="0" max="100" value="0">${ico("speak:" + id, "volume-2", "ฟังโค้ชภาษาอังกฤษ")}</div>
 <p>${tech}</p><b>หายใจเข้าเมื่อ${inhale} ออกเมื่อ${exhale}</b><p>ไม่กลั้นหายใจ · ระวัง${error}</p>${moves[id] ? "<small>ภาพสาธิตสร้างด้วย AI ไม่ใช่บุคคลจริง ใช้ดูจังหวะท่า ให้ยึดคำแนะนำเป็นหลัก</small>" : ""}
 ${btn("move:" + alt, "ทางเลือก · " + exercises[alt][0] + " " + icon("chevron-right"), "wide")}
 ${tracks[id] ? btn("scan:"+id, icon("scan-line") + " สแกนนับครั้งและเช็กแนว", "outline wide") : "<small>ท่านี้ใช้การนับเอง</small>"}
 ${weightBlock(id,w,db.profile.easy)}
 ${!db.timer&&!db.active?(available(id,place,gear)?btn("solo:"+id,icon("play")+" ฝึกเฉพาะท่านี้","wide primary"):"<p>ยังไม่ได้ระบุอุปกรณ์นี้สำหรับสถานที่ปัจจุบัน เลือกท่าทดแทนหรือเปลี่ยนสถานที่</p>"):""}`,
  );
  focusMove = id;
  if (filmed(id)) loadClip(id);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) animate();
  else if (filmed(id)) seekClip(0);
  else frame(0);
}
// A blob plays from the offline copy too: Safari only streams video from servers that send ranges.
async function loadClip(id) {
  const video = $(".demo video");
  try {
    const answer = await fetch("./moves/" + id + ".mp4");
    if (!answer.ok) return;
    const url = URL.createObjectURL(await answer.blob());
    if (!video.isConnected) return URL.revokeObjectURL(url);
    clipUrl = url;
    video.onloadeddata = () => {
      video.currentTime = Math.min($("#frame").value / 100, 0.99) * video.duration;
      if (animation) video.play().catch(() => video.isConnected && stopDemo());
    };
    video.src = url;
  } catch {
    // The first picture stays on screen when the clip cannot load.
  }
}
function seekClip(t, move = true) {
  const { turn, down } = moves[focusMove];
  const video = $(".demo video"), out = t < turn !== down;
  if (move && video.duration) video.currentTime = Math.min(t, 0.99) * video.duration;
  $("#frame").value = Math.round(t * 100);
  $("#breath").textContent = (out ? "ออก · " : "เข้า · ") + exercises[focusMove][out ? 6 : 5];
}
function frame(t, up = true) {
  if (!focusMove) return;
  // Photo pairs hold each end of the move and change over quickly in between.
  if (moves[focusMove]) $(".pair .pose:last-child").style.opacity = Math.max(0, Math.min(1, t * 5 - 2));
  else $(".demo svg").innerHTML = draw(focusMove, t);
  const slider = $("#frame");
  slider.value = Math.round(t * 100);
  slider.dataset.direction = up ? "up" : "down";
  slider.dataset.last = slider.value;
  $("#breath").textContent =
    (up ? "ออก · " : "เข้า · ") + exercises[focusMove][up ? 6 : 5];
}
function animate() {
  const slider = $("#frame");
  if (filmed(focusMove)) {
    const video = $(".demo video");
    $("#playDemo").innerHTML = icon("pause");
    video.play().catch(() => {});
    const follow = () => {
      if (video.duration) seekClip(video.currentTime / video.duration, false);
      animation = requestAnimationFrame(follow);
    };
    animation = requestAnimationFrame(follow);
    return;
  }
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
  $(".demo video")?.pause();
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
 <div class="row">${btn("testVoice", icon("play") + (previewCue === "intro" ? " ทดลองฟัง" : " ฟังคำแนะนำ"), "grow")}${btn("stopVoice", "หยุดเสียง", "compact")}</div>
 ${btn("testRest",icon("play")+" ลองเสียงจบเซ็ตและเตือนพักแบบย่อ","wide")}
 ${toggle("coachEnabled", "เปิดเสียงโค้ชระหว่างฝึก", !v.muted)}
 <small>บอกจบเซ็ตและเวลาพัก เตือนเมื่อเหลือ 10 วินาที แล้วบอกท่าถัดไปอัตโนมัติ เสียงออกตามอุปกรณ์เสียงที่เครื่องเลือกไว้ ลองฟังก่อนเริ่ม</small>
 ${toggle("optAwake", "ขอเปิดหน้าจอค้างขณะฝึก", !!v.awake)}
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
  speak(voice, v.rate, [].concat(id).map(k=>script[k]).join(" "));
}
function recentChecks() {
  return db.checks
    .filter(
      (x) => offset(x.date, dayKey()) >= 0 && offset(x.date, dayKey()) < 14,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}
function pictureLab(kind) {
 const meal=kind==="food";
 modal(meal?"Meal scan":"Photo check",`
   <p>${meal?"ถ่ายอาหารทีละจาน เห็นทั้งจานในแสงสว่าง แล้วเลือกเมนูที่ใกล้เคียงและปริมาณจริง":"เลือกภาพที่เห็นทั้งตัวและอุปกรณ์ เพื่อเทียบกับท่าตัวอย่างในคลัง ภาพนิ่งนับครั้งไม่ได้"}</p>
   <label class="filePick">${icon("camera")} เลือกรูป${meal?"อาหาร":"ท่าฝึก"}หรือถ่ายใหม่<input type="file" id="matchFile" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" data-kind="${kind}"></label>
   <small>${onDevice}</small><small>JPEG, PNG, WebP หรือ HEIC เมื่อรองรับ สูงสุด 20 MB</small>
   <div class="row tryImages">${(meal?(packOf()==="thai"?["basil","soup","snack"]:["snack"]):["squat","press","upper"]).map((k,i)=>btn("tryPhoto:"+k,shot(k)+"ลองภาพ "+(i+1),"flat")).join("")}</div>
   <div id="matchPanel"></div>
   ${meal?btn("portion:"+packIds(packOf())[7],"เลือกเมนูเองและคำนวณ","flat wide"):btn("scan","เปิดกล้องนับครั้ง","flat wide")}
   <details><summary>ระบบเทียบภาพอย่างไร</summary><p>เมื่อเลือกรูป แอปเทียบภาพกับคลังตัวอย่างในเครื่องของคุณ การเทียบภาพอาจคลาดเคลื่อนจากแสง ฉาก หรือเมนูหน้าตาคล้ายกัน</p></details>`);
}
let recognitionQueue=Promise.resolve();
async function matchFile(file) {
 const panel=$("#matchPanel"),input=$("#matchFile");
 if(!panel||!input)return;
 const own=typeof file!=="string"; // The sample pictures are always free.
 if(own&&account.left("scans")<1){upgrade("scan");return}
 const kind=input.dataset.kind;
 panel.innerHTML='<canvas id="selectedImage" hidden></canvas><p id="reading" role="status">กำลังเปิดรูป…</p><div id="matches"></div>';
 const canvas=$("#selectedImage"),out=$("#reading"),results=$("#matches");
 const stillHere=()=>canvas.isConnected;
 try{
   const job=recognitionQueue.then(()=>stillHere()?recognize(file,canvas,kind,(t)=>{if(stillHere())out.textContent=t}):null);
   recognitionQueue=job.then(()=>{},()=>{});
   const r=await job;
   if(!stillHere()||!r)return;
   if(!r.matches.length){
      out.textContent=kind==="food"?"ภาพไม่ชัดหรือไม่มีเมนูที่ใกล้พอ ลองถ่ายเฉพาะจาน หรือเลือกเมนูเอง":"ยังไม่เจอท่าใกล้เคียงในคลัง ลองเปลี่ยนมุมหรือใช้กล้องนับครั้ง";
      return;
   }
   if(own)account.spend("scans");
   if(kind==="food"){
     const global=packOf()==="global",ids=global?[...new Set(r.matches.flatMap(({id})=>mealsLike(dishFamily(id))))].slice(0,4):r.matches.map(({id})=>id);
     if(!ids.length){out.textContent="ภาพไม่ชัดหรือไม่มีเมนูที่ใกล้พอ ลองถ่ายเฉพาะจาน หรือเลือกเมนูเอง";return;}
     out.textContent=global?"มื้อประเภทที่ภาพคล้าย · เลือกที่ตรงกับจานของคุณ แล้วปรับส่วน":"เมนูที่ภาพคล้าย · แตะเมนูเพื่อตรวจส่วนและคำนวณ";
     results.innerHTML=ids.map(id=>btn("portion:"+id,platePic(id)+`<span class="grow">${food[id][0]}<small>${global?"":dishTag(id)+" · "}${kcal[id].join("–")} kcal / ส่วน${!global&&hints(id)?"<br>ภาพในคลังมี"+hints(id):""}</small></span>`+icon("chevron-right"),"matchCard")).join("")+"<small>ภาพเดียววัดกรัมหรือปริมาณน้ำมันไม่ได้ ตัวเลขมาจากสูตรในคลัง</small>";
   }else{
     out.textContent=r.note||"ภาพที่ดูใกล้เคียง · แตะเพื่อดูมุมกล้องและอุปกรณ์";
     results.innerHTML=r.matches.map(({id})=>{
      const ref=example(id);
      if(!ref)return "";
      return btn("showRef:"+id,shot(id)+'<span class="grow">'+ref.name+'<small>'+ref.angle+" · "+ref.equipment+'</small></span>'+icon("chevron-right"),"matchCard")
     }).join("")+"<small>จุดบนภาพถ้ามีเป็นการประมาณสองมิติจากเครื่องเท่านั้น ใช้วัดไขมัน น้ำหนัก หรือประเมินการบาดเจ็บไม่ได้</small>";
   }
   if(stillHere())canvas.scrollIntoView({block:"start",behavior:"instant"});
 }catch(e){if(stillHere())out.textContent=e.message==="decode"?"เปิดรูปไม่ได้ ลองไฟล์ JPEG หรือ PNG ขนาด 96 พิกเซลขึ้นไป":"โมเดลยังไม่พร้อมบนเครื่องนี้ เลือกเองได้"}
}
function portion(id){
 modal("ประเมินพลังงาน",`<form id="portionForm">
 ${select("dishId","เมนูในคลัง",packIds(id<thaiCount?"thai":"global").map(i=>[i,food[i][0]]),id)}
 <div class="row recipe" id="portionDetails"></div>
 ${input("portions","ปริมาณที่กิน (เท่าของสูตร)",1,.1,5,.05,true)}
 <div class="row">${[.5,1,1.5,2].map(v=>btn("amount:"+v,v+"×","grow")).join("")}</div>
 <details><summary>ข้าว น้ำมัน ไข่ หรือนมที่เพิ่มนอกสูตร</summary>
 ${input("extraRice","ข้าวสุกเพิ่ม (กรัม)",0,0,500,1,true)}
 ${input("extraOil","น้ำมันเพิ่ม (ช้อนชา)",0,0,10,.25,true)}
 ${input("extraEgg","ไข่ต้มเพิ่ม (ฟอง)",0,0,6,1,true)}
 ${input("extraMilk","นมจืดเต็มมันเนย (มล.)",0,0,1000,1,true)}</details>
 <output id="estimate" aria-live="polite"></output>
 <small>ประมาณจากสูตรและส่วนที่กรอก ปริมาณน้ำมัน เนื้อสัตว์ และเครื่องปรุงจริงอาจต่างออกไป บันทึกเฉพาะเมื่อกินจริง</small>
 <button class="wide primary">ยืนยันและบันทึกมื้อนี้</button></form>`);
 displayEstimate()
}
function mealInput(){
 return {date:dayKey(),id:number("dishId"),portions:number("portions"),extraRice:number("extraRice"),extraOil:number("extraOil"),extraEgg:number("extraEgg"),extraMilk:number("extraMilk")}
}
function displayEstimate(){
 const draft=mealInput();
 $("#portionDetails").innerHTML=platePic(draft.id)+"<small>"+food[draft.id][1]+"</small>";
 const {low,high,protein}=mealValue(draft);
 $("#estimate").innerHTML=$("#portionForm").checkValidity()?`<strong>${low}–${high} kcal</strong> โปรตีนราว ${protein} กรัม`:"ตรวจปริมาณที่กรอก";
}

function dish(i, label = "") {
  const [name, ingredients, g, price, swap] = food[i];
  return `<details class="dish"><summary>${platePic(i)}<span class="grow">${label ? "<small>" + label + "</small>" : ""}${name}</span><b>${g} g</b></summary><p>${ingredients}</p><b>${kcal[i].join("–")} kcal / ส่วน</b><p>${price ? `ประมาณ ${price} บาท · ประหยัดขึ้นด้วยวิธีนี้ — ` : ""}${swap}</p>${btn("eat:" + i, icon("plus") + " บันทึกว่ากินวันนี้", "outline")}${btn("portion:"+i,"ปรับปริมาณ","flat")}</details>`;
}
const packOf = () => db.profile.pack || (english ? "global" : "thai");
const enabledBulk = () => aim(db.profile) === "bulk";
function energyText(v) {
 return (v.low===v.high?v.low:v.low+"–"+v.high)+" kcal";
}
const aimNames = { bulk: "เพิ่มกล้าม", cut: "ลดไขมัน", keep: "คงน้ำหนัก" };
const many = (n) => n.toLocaleString("en-US");
function fuelBoard(meals){
 const goal=target(db.profile),eaten=consumedToday(meals),middle=Math.round((eaten.low+eaten.high)/2);
 const meter=(name,now,to,unit)=>`<div class="meter"><span>${name}</span><b>${many(now)}<small> ${to?"/ "+many(to)+" ":""}${unit}</small></b><div class="track" aria-hidden="true"><i style="width:${to?Math.min(100,now/to*100):0}%"></i></div><small>${to?(now>=to?"ถึงเป้าแล้ว":"เหลือ "+many(Math.round(to-now))+" "+unit):"ยังไม่มีเป้า"}</small></div>`;
 return `<section class="fuelBoard" aria-label="เป้าวันนี้"><div class="row between"><div class="segments" role="group" aria-label="เป้าหมายอาหาร">${aims.map(k=>btn("aim:"+k,aimNames[k],k===aim(db.profile)?"active":"",`aria-pressed="${k===aim(db.profile)}"`)).join("")}</div>${btn("bulk",icon("sliders-horizontal")+" ตั้งเป้า","link")}</div>
 <div class="meters">${meter("แคลอรี",middle,goal?.kcal,"kcal")}${meter("โปรตีน",Math.round(eaten.protein),goal?.protein,"g")}</div>
 ${!goal?.kcal&&!(db.profile.age<18&&db.profile.age!=null)?btn("bulk","กรอกน้ำหนัก ส่วนสูง อายุ เพื่อคำนวณเป้า "+icon("chevron-right"),"flat wide"):""}
 ${goal?.light?"<small>น้ำหนักตอนนี้ค่อนข้างน้อยเทียบกับส่วนสูง แอปจึงไม่ลดพลังงานให้ คุยกับแพทย์หรือนักกำหนดอาหารก่อนลด</small>":goal?.kcal?`<small>${goal.guess?"ประมาณจากสูตร":"จากค่าที่คุณกรอก"} · คงน้ำหนัก ${many(goal.base)} ${goal.added?(goal.added>0?"+ ":"− ")+many(Math.abs(goal.added)):""} kcal · ${meals.length?"ใช้ค่ากลางของช่วงที่จด":"ยังไม่ได้จดมื้อวันนี้"}</small>`:""}</section>`;
}
function extraDish(day) {
 const id=extraOf(packOf(),day),[name,items,swap,lo,hi,g,min,max]=extras[id];
 return `<details class="extraDish" open><summary>${icon("flame")}<span class="grow"><small>ชุดเสริม · แบ่งกินระหว่างวัน</small>${name}</span><b>+${g} g</b></summary>
 <p>${items}</p><strong>+ ${lo}–${hi} kcal</strong>${max?` · ฿${min}–${max}`:""}
 <small>${swap}</small>
 <div class="row">${btn("boostHalf:"+id,"กินครึ่งส่วน","grow")}${btn("boost:"+id,"กินเต็มส่วน","outline grow")}</div></details>`;
}
function settingsBulk(){
 const p=db.profile, minor=p.age!=null&&p.age<18, lb=p.unit==="lb", inches=p.height?Math.round(p.height/2.54):null;
 const r=review(db);
 modal("เป้าอาหารต่อวัน",minor?`<p>ช่วงที่ยังเติบโตให้กินครบมื้อและปรึกษาผู้ปกครองกับนักกำหนดอาหารก่อนตั้งเป้าพลังงานเฉพาะตัว</p>${btn("profile","ดูโปรไฟล์","wide")}`:`<form id="bulkForm">
 ${select("aimChoice","เป้าหมาย",aims.map(k=>[k,aimNames[k]]),aim(p))}
 <div class="fields">${weightInput("bodyKg",`น้ำหนัก (${unitName()})`,p.kg,20,400,.01)}${lb?input("bodyFeet","ส่วนสูง (ฟุต)",inches&&Math.floor(inches/12),3,8,1)+input("bodyInches","นิ้ว",inches&&inches%12,0,11,1):input("bodyTall","ส่วนสูง (ซม.)",p.height,100,250,.1)}${input("bodyAge","อายุ",p.age,1,120,1)}</div>
 ${select("bodySex","เพศตามสูตรคำนวณ",[["","ไม่ระบุ"],["f","หญิง"],["m","ชาย"]],p.sex||"")}
 <div id="surplusRow">${select("delta","เพิ่มจากฐาน",[[5,"5% · เพิ่มทีละน้อย"],[10,"10% · ค่อย ๆ เพิ่ม"],[15,"15% · เพิ่มมากขึ้น"]],p.surplus??10)}</div>
 <output id="bulkEstimate" aria-live="polite"></output>
 <details ${p.planBase||r.proposal?"open":""}><summary>รู้พลังงานที่กินแล้วน้ำหนักคงที่อยู่แล้ว</summary>
 <p>กรอกค่าเฉลี่ยต่อวันรวมของว่างและเครื่องดื่ม แอปจะใช้ค่านี้แทนสูตร เว้นว่างได้หากยังไม่รู้</p>
 ${p.age==null?toggle("isAdult","อายุ 18 ปีขึ้นไป · สำหรับคำนวณเป้าส่วนตัว",!!p.adult):""}
 ${input("planBase","พลังงานช่วงน้ำหนักคงที่ (kcal / วัน)",p.planBase,1000,8000,1)}
 ${r.proposal?btn("useObserved","ใช้ค่ากลางจากบันทึก 14 วัน "+r.proposal,"wide outline"):""}
 <p>วิธีหา: จดทุกมื้อและกดยืนยันว่าครบวัน 14 วันติดต่อกัน ชั่งช่วงเวลาใกล้กันอย่างน้อย 4 วันต่อสัปดาห์ เมื่อค่าเฉลี่ยสองสัปดาห์ต่างกันน้อยกว่า 0.25% แอปจะแสดงค่ากลางให้พิจารณาเอง</p></details>
 <small>ค่าประมาณสำหรับผู้ใหญ่ทั่วไป ร่างกายแต่ละคนต่างกัน ดูแนวโน้มน้ำหนักสองสัปดาห์แล้วค่อยปรับ หากตั้งครรภ์ มีโรคประจำตัว หรือเคยมีปัญหาการกิน ให้ปรึกษาแพทย์หรือนักกำหนดอาหารก่อน</small>
 <button class="primary wide">บันทึกเป้าอาหาร</button></form>`);
 if(!minor)displayBulk();
}
function bulkDraft(){
 const p={...withAim(db.profile,val("aimChoice")),kg:weightOf("bodyKg",db.profile.kg),age:number("bodyAge"),surplus:number("delta")};
 if($("#isAdult"))p.adult=$("#isAdult").checked;
 const tall=$("#bodyTall")?number("bodyTall"):number("bodyFeet")?Math.round((number("bodyFeet")*30.48+(number("bodyInches")||0)*2.54)*10)/10:null;
 for(const [k,v] of [["height",tall],["sex",val("bodySex")],["planBase",number("planBase")]])if(v)p[k]=v;else delete p[k];
 return p;
}
function displayBulk(){
 const p=bulkDraft(),goal=target(p),way=aim(p);
 $("#surplusRow").hidden=way!=="bulk";
 $("#bulkEstimate").innerHTML=!$("#bulkForm").checkValidity()?"ตรวจตัวเลขที่กรอก":goal?.kcal?`<strong>${many(goal.kcal)} kcal${goal.protein?" · "+goal.protein+" g โปรตีน":""}</strong>คงน้ำหนัก ${many(goal.base)}${goal.added?(goal.added>0?" + ":" − ")+many(Math.abs(goal.added)):""} kcal`:"ยังไม่มีเป้าเฉพาะตัว";
}
function weighIn(){
 const d=dayKey(), entry=bodyWeights(db).find(([k])=>k===d);
 modal("ชั่งน้ำหนัก",`<form id="weighForm"><p>บันทึกวันนี้ · ${short(d)} ชั่งเวลาใกล้เคียงกัน เช่น หลังตื่นนอน ก่อนมื้อแรก</p>
 ${weightInput("weighKg",`น้ำหนักที่ชั่งได้ (${unitName()})`,entry?.[1],20,400,.01,true)}
 <button class="primary wide">${entry?"แก้ค่าวันนี้":"บันทึกในเครื่อง"}</button></form>`);
}
function saveWeight(kg) {
 const date=dayKey();
 db.weights=(db.weights||[]).filter(w=>w.date!==date);
 if(kg!=null)db.weights.push({date,kg});
 const existing=db.checks.find(x=>x.date===date);
 if(existing)existing.kg=kg;
}
function progressBulk(){
 const r=review(db);
 return `<div class="bulkReview">
 ${section("น้ำหนักและพลังงาน",btn("weigh",icon("plus")+" ชั่งวันนี้","link"))}
 ${r.percent==null?`<p>ชั่งสัปดาห์นี้ ${r.n[0]}/7 วัน · สัปดาห์ก่อน ${r.n[1]}/7 วัน</p>`:
 `<b class="accent">${shown(r.prior).toFixed(2)} → ${shown(r.current).toFixed(2)} ${unitName()} (${r.percent>0?"+":""}${r.percent.toFixed(2)}%)</b><small>ค่าเฉลี่ย 7 วันล่าสุดเทียบกับ 7 วันก่อนหน้า</small>`}
 ${r.weights.length?chart(`น้ำหนัก (${unitName()})`,r.weights.map(([day,kg])=>[day,shown(kg)])):""}
 <small>จดครบวัน ${r.intake.length}/14 วัน${r.avg?" · เฉลี่ย "+energyText(r.avg)+" / วัน":""}</small>
 ${isAdult(db.profile)?`<p>${nextReview(r,aim(db.profile))}</p><small>น้ำ เกลือ และเวลาที่ชั่งมีผลต่อตัวเลข น้ำหนักไม่ได้แยกกล้ามเนื้อออกจากไขมัน</small>`:""}
 ${r.proposal?btn("bulk","ทบทวนฐานพลังงานจาก 14 วัน","wide outline"):""}
 ${r.intake.length?`<details><summary>พลังงานวันที่บันทึกครบ</summary>${r.intake.map(v=>`<p>${short(v.date)} · ${energyText(v)} · ${v.protein} g</p>`).join("")}</details>`:""}
 </div>`;
}
function loggedFuel(meals){
 const consumed=consumedToday(meals),all=target(db.profile),goal=all?.kcal?all:null;
 const done=db.completeDays?.includes(dayKey());
 let note="";
 if(goal&&meals.length){
  if(goal.kcal>consumed.high)note="จากที่จดไว้ ยังห่างเป้าประมาณ "+(goal.kcal-consumed.high)+"–"+(goal.kcal-consumed.low)+" kcal";
  else if(goal.kcal>=consumed.low)note="เป้าอยู่ในช่วงประมาณของวันนี้ ใช้ความหิวและแรงฝึกประกอบ";
  else note="ยอดที่จดสูงกว่าเป้า ไม่ต้องอดชดเชย ให้ดูแนวโน้มหลายวัน";
 }
 return `${section("ที่กินวันนี้",btn("checkin","เช็กพลังงาน","link"))}
 <div class="macro"><strong>${consumed.protein} g</strong> จาก ${meals.length} มื้อที่บันทึก</div>
 ${meals.length?`<b class="accent">ประมาณ ${energyText(consumed)}</b><small>${note}</small>`:""}
 ${meals.length?meals.map(m=>`<div class="row between meal"><span>${mealName(m)}<small>${m.portions??1} ส่วน · ${energyText(mealValue(m))} · ${mealValue(m).protein} g</small></span>${ico("uneat:"+db.meals.indexOf(m),"minus","ลบมื้อ "+mealName(m))}</div>`).join(""):"<p>กดชื่อเมนูเพื่อดูปริมาณและบันทึกเฉพาะที่กินจริง</p>"}
 ${btn("labelMeal",icon("plus")+" กรอกแคลและโปรตีนจากฉลาก","flat wide")}
 ${meals.length?btn("completeDay",done?"จดครบแล้ว · เลิกยืนยันวันนี้":"ยืนยันว่าบันทึกครบทั้งวัน",done?"wide outline":"wide"):""}
 ${progressBulk()}`;
}
function reopenDay(){
 db.completeDays=(db.completeDays||[]).filter(d=>d!==dayKey());
}

function nutrition() {
  const pack = packOf(),
    global = pack === "global",
    menus = menusOf(pack),
    ids = packIds(pack),
    list = menus[mealDay],
    sumPlan = planned(mealDay,enabledBulk(),pack),
    meals = db.meals.filter((x) => x.date === dayKey());

  return (
    `<div class="banner fuel">${shot(global?"snack":["basil","soup","snack"][mealDay%3])}<div><div class="kicker">${ids.length} เมนู &nbsp; / &nbsp; ${global?"Global":"Thai"}</div><h1>Fuel plan</h1>${btn("image:food",icon("camera")+" ประเมินแคลจากรูป","primary")}</div></div>
    ${fuelBoard(meals)}` +
    `<div class="columns fuelColumns"><section>
 <div class="row between packs"><span>Cuisine Pack</span><div class="segments" role="group" aria-label="Cuisine Pack">${[["global","Global"],["thai","Thai"]].map(([k,name])=>btn("cuisine:"+k,name,k===pack?"active":"",`aria-pressed="${k===pack}"`)).join("")}</div></div>
 <div class="segments">${["แผน 7 วัน", "ทุกเมนู (" + ids.length + ")"].map((name, i) => btn("foodTab:" + i, name, i === foodTab ? "active" : "")).join("")}</div>
 ${
   foodTab
     ? `<div class="dishes">${ids.map((i) => dish(i)).join("")}</div>`
     : `<div class="grid7">${["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"].map((a, i) => btn("menu:" + i, a, i === mealDay ? "active" : "", `aria-label="${a} ${days[i]}"`)).join("")}</div>
 <div class="macro"><strong>${sumPlan.protein} g</strong> ตามแผน${global?"":` · ฿${sumPlan.min}–${sumPlan.max}`}</div>
 <small>${energyText(sumPlan)} · ${enabledBulk()?"รวมชุดเสริมเต็มส่วนแล้ว ปรับให้เข้ากับเป้าจริง":"ตัวอย่างต่อวัน"}</small>
 <div class="dishes">${list.map((i, k) => dish(i, slots[k])).join("")}</div>
 ${enabledBulk()?extraDish(mealDay):""}`
 }
 </section><section>
 ${loggedFuel(meals)}
 <h3>ปรับตามร่างกาย</h3><p>${adjustment(recentChecks().map(x=>({...x,kg:null})))}</p>
 <details open><summary>กินอย่างไรในวันฝึกเช้า</summary>
 <p>ถ้าหิวก่อนฝึก เลือกของว่างที่ย่อยง่ายตามเวลาที่มี ไม่ต้องอดอาหาร หลังฝึกกินมื้อเช้าที่มีข้าวหรือขนมปังกับโปรตีน เติมผัก ผลไม้ ไขมัน และน้ำให้พอตลอดวัน วันพักย้ายของว่างได้</p>
 <p>น้ำหนักเนื้อสัตว์เป็นส่วนกินได้หลังปรุง ตัวเลขเป็นค่าประมาณต่อจาน การเปลี่ยนวัตถุดิบทำให้ยอดต่างไป หลีกเลี่ยงอาหารที่แพ้ หากอายุต่ำกว่า 18 ปี มีโรคไตหรือข้อจำกัดอาหาร คุยกับผู้เชี่ยวชาญก่อนใช้เป้านี้${global?"":" ราคาเป็นค่าประมาณ ไม่ใช่ราคาหน้าร้าน"}</p></details>
 <details><summary>แผนทั้งสัปดาห์</summary>${menus.map((m, i) => btn("menu:" + i, days[i] + " · " + planned(i,enabledBulk(),pack).protein + " g · "+energyText(planned(i,enabledBulk(),pack)), "flat wide")).join("")}</details>
 </section></div>`
  );
}
function chart(label, samples, max = 0) {
  if (!samples.length) return `<p>ยังไม่มีข้อมูล${label}</p>`;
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
let progressMove;
function exerciseTrend(){
 const ids=[...new Set(db.log.slice().reverse().flatMap(a=>a.sets.map(s=>s.id)))];
 if(!ids.length)return "";
 const id=ids.includes(progressMove)?progressMove:ids[0];
 const rows=progressFor(db.log,id).slice(-14);
 const form=rows.filter(r=>r.cycles),full=account.isPro();
 const last=rows.at(-1),before=rows.at(-2);
 const type=loadType(id),body=type==="body";
 const unit={body:"",pair:"ต่อลูก",single:"ลูกเดียว",side:"ต่อข้าง",bar:"รวมบาร์"}[type];
 const delta=before?(body?last.reps-before.reps:shown(last.peak-before.peak)):null;
 return `<div class="movementReport">
 ${section("พัฒนาการรายท่า",btn("move:"+id,"ดูท่า "+icon("arrow-up-right"),"link"))}
 ${select("reportMove","เลือกจากประวัติ",ids.map(k=>[k,exercises[k][0]]),id)}
 <small>ครั้งล่าสุด ${when(last.end)} · ${last.sets} เซ็ต · ${last.reps} ครั้ง${both(id)?" ต่อข้าง":""}</small>
 ${!full?btn("upgrade:stats",icon("lock-keyhole")+" กราฟ 12 สัปดาห์ · Pro","wide outline"):chart(body?"จำนวนครั้งรวม"+(both(id)?"ต่อข้าง":""):"น้ำหนักสูงสุดที่ใช้ · "+unitName()+" "+unit,rows.map(r=>[dateAt(r.end),body?r.reps:shown(r.peak)]))}
 ${delta!=null?`<b>เทียบครั้งก่อน ${delta>0?"+":""}${delta} ${body?"ครั้ง":unitName()+" "+unit}</b>`:"<small>เมื่อฝึกท่านี้อีกครั้ง จะเห็นผลต่างที่นี่</small>"}
 ${form.length&&full?`<details><summary>${icon("scan-line")} จังหวะจากกล้อง</summary>
 ${chart("เวลาต่อรอบเฉลี่ย (วินาที)",form.map(r=>[dateAt(r.end),r.tempo]))}
 <small>รวม ${sum(form,r=>r.cycles)} รอบที่กล้องอ่านครบ เฉพาะครั้งฝึกที่มีข้อมูลกล้อง จำนวนในประวัติอาจต่างเมื่อแก้ด้วยมือ</small></details>`:""}
 <p>${loadAdvice(id,db.log,current(),db.profile.easy,increment(id),starter()).text}</p>
 <small>เทียบครั้งฝึกของท่าเดียวกัน ดูจำนวนเซ็ต ครั้ง และ RIR ประกอบ ตัวเลขนี้ไม่ได้วัดมวลกล้ามเนื้อ</small>
 </div>`;
}

function healthPanel() {
  const h = db.health;
  if (!h) return "";
  const top = section("Health & Recovery", btn("dropHealth", icon("trash-2") + " ลบ", "link"));
  const works = h.workouts.filter((x) => dateAt(x.end) > shift(dayKey(), -healthSpan));
  return `${top}
 <div class="row between"><div class="segments">${[7, 30].map((n) => btn("healthSpan:" + n, n + " วัน", n === healthSpan ? "active" : "", `aria-pressed="${n === healthSpan}"`)).join("")}</div><small>ส่งออกเมื่อ ${when(h.at)} · ข้อมูลย้อนหลัง ไม่ใช่ค่าสด</small></div>
 <div class="healthGrid">${Object.entries(healthInfo)
   .filter(([k]) => h.metrics[k])
   .map(([k, [name, unit, bars]]) => {
     const m = h.metrics[k], heavy = k === "weight";
     if (heavy) unit = unitName();
     const all = heavy ? m.days.map((d) => ({ ...d, value: shown(d.value) })) : m.days,
       days = recentDays(all, healthSpan),
       mean = average(k, days, h.at),
       show = (v) => v.toLocaleString("th-TH");
     const last = days.at(-1) || all.at(-1);
     return `<figure class="measure"><figcaption>${name}</figcaption>
 <div class="macro"><strong>${show(last.value)}</strong> ${unit}<small>${short(last.date)}</small></div>
 ${days.length ? healthPlot(days, healthSpan, bars) : `<p>ไม่มีค่าใน ${healthSpan} วันล่าสุด</p>`}
 ${mean ? `<small>เฉลี่ย ${show(mean.value)} ${unit} จาก ${mean.n} วันที่มีข้อมูล</small>` : ""}
 ${days.length ? `<small>ต่ำสุด ${show(Math.min(...days.map((d) => d.value)))} · สูงสุด ${show(Math.max(...days.map((d) => d.value)))} ${unit}</small>` : ""}
 <small>ล่าสุดจาก ${esc(m.source)} · ${when(m.at)}</small></figure>`;
   })
   .join("")}</div>
 ${h.workouts.length ? `<details><summary>Workout จาก Apple Health · ${works.length} ครั้งใน ${healthSpan} วัน</summary>${works.slice().reverse().map((x) => `<p>${esc(x.kind)} · ${clock(x.end - x.start)}${x.kcal == null ? "" : " · " + Math.round(x.kcal) + " kcal"}<small> ${when(x.start)} · ${esc(x.source)}</small></p>`).join("")}</details>` : ""}
 <small>วันที่ไม่มีข้อมูลเว้นว่างไว้ ค่าเหล่านี้ใช้ดูแนวโน้มของตัวเอง ไม่ใช่การวินิจฉัย และไม่ใช้ตัดสินว่าฝึกต่อได้ปลอดภัย</small>`;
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
    (db.health ? `<section id="health">${healthPanel()}</section>` : "") +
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
         `<p>${x.date} · ${x.effort}/10 · ${talkNames[x.talk]} ${x.kg ? " · " + load(x.kg) : ""}</p>`,
     )
     .join("") || "<p>ยังไม่มีบันทึก</p>"
 }</details>
 <h2>คาร์ดิโอ</h2>
 ${cardio ? btn("nav:0", "กลับไปฝึกต่อ", "wide") : `<div class="row">${["walk", sportOf(db.profile) === "walk" ? "run" : sportOf(db.profile)].map((k) => btn("cardio:" + sports[k][0], icon({ walk: "footprints", cycle: "bike" }[k] || "timer") + " " + sports[k][1], "grow")).join("")}</div>`}
 <details><summary>Talk test และระดับการฝึก</summary><p>ระดับปานกลางยังพูดเป็นประโยคได้แต่ร้องเพลงลำบาก ถ้าพูดได้ไม่กี่คำให้ผ่อนลง</p>${conditioningTips("W", current())}</details>
 ${section("Heart rate")}
 <div class="macro">${icon("heart-pulse")} <strong>${last?.bpm ?? "—"}</strong> BPM</div>
 <small>${last ? last.source + " · " + sampleTime(last.at) : "unavailable · ยังไม่มีการวัด"}</small><p>ค่านี้มาจากบันทึกที่คุณกรอกหรือนำเข้า ไม่ใช่ชีพจรสด</p>
 <div class="row">${btn("csv", icon("upload") + " นำเข้าข้อมูลสุขภาพ (CSV)", "grow")}${btn("manual", "กรอก BPM", "compact")}</div>
 ${pulsePlot(db.pulse.slice(-50))}
 <details><summary>ประวัติชีพจร (${db.pulse.length})</summary>${
   db.pulse
     .slice(-50)
     .reverse()
     .map((x) => `<p>${sampleTime(x.at)} · ${x.bpm} BPM · ${x.source}</p>`)
     .join("") || "<p>ยังไม่มีบันทึก</p>"
 }</details>
 </section><section><div id="trend">${exerciseTrend()}</div>${section("ประวัติ", `<small>${events.length} ครั้ง</small>`)}
 ${events.map((a) => `<details><summary><span class="grow">${titles[a.kind]}<small>${when(a.end)}${a.place ? " · " + locations[a.place] : ""}</small></span>${clock(a.elapsed)}</summary>${sessionMeasures(a)}${a.sets ? logDetails(a) + shareButton(a) : "<p>เวลาที่จับจริง ไม่รวมช่วงหยุดนาฬิกา</p>"}</details>`).join("") || "<p>จบการฝึกพร้อมเซ็ตอย่างน้อยหนึ่งชุด หรือบันทึกเวลาคาร์ดิโอ เพื่อสร้างกราฟแรก</p>"}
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
 ${weightInput("weight", `น้ำหนักวันนี้ (${unitName()}) · ไม่บังคับ`, bodyWeights(db).find(([k])=>k===dayKey())?.[1], 20, 400)}
 <p>${stopInfo}</p><button class="primary wide">บันทึกวันนี้</button></form>`,
  );
}
function csv() {
  previewHealth = null;
  modal(
    "นำเข้าข้อมูลสุขภาพ (CSV)",
    `<p>ไม่บังคับ ใช้ดูชีพจรของการฝึกหนึ่งครั้งเทียบกับเวลาในประวัติ ไฟล์ถูกอ่านในเครื่องนี้และไม่ถูกส่งต่อ</p>
 <p>หัวตาราง <code>time,bpm</code> แต่ละบรรทัดเป็นเวลา ISO 8601 พร้อมเขตเวลา ตามด้วยชีพจรจำนวนเต็ม 20–260 เรียงเก่าไปใหม่ ไม่เกิน 6 ชั่วโมง 5,000 แถว และ 1 MB</p>
 <code>2027-01-04T18:30:00Z,128</code>
 <label>ไฟล์การฝึก<input id="csvFile" type="file" accept=".csv,text/csv,.json,application/json"></label><div id="preview"></div>`,
  );
}
function manual() {
  const now = new Date();
  modal(
    "บันทึกชีพจร",
    `<form id="manualForm" data-opened="${now.getTime()}">${input("bpm", "BPM ที่วัดได้", "", 20, 260, 1, true)}<label>เวลาที่วัดในเครื่อง<input id="at" type="datetime-local" step="1" required value="${dayKey()}T${smallTime(now)}"></label><button class="primary wide">บันทึก</button></form>`,
  );
}
function profile() {
  const p = db.profile;
  modal(
    "ตั้งค่าการฝึก",
    `${unitPicker()}${btn("goal", `เป้าหมาย คาร์ดิโอ และระดับ · ${p.goal ? goals[p.goal][0] : "ยังไม่ได้เลือก"} ` + icon("chevron-right"), "wide")}<form id="profileForm"><p>กรอกในเครื่องเท่านั้น ข้ามอายุและน้ำหนักได้ ปรับตามความพร้อมจริง</p>
 <label>วันจันทร์ที่เริ่มสัปดาห์แรก<input type="date" id="anchor" min="2000-01-03" max="2199-01-01" required value="${p.anchor}"></label>
 <div class="row">${input("age", "อายุ (ปี)", p.age, 1, 120, 1)}${weightInput("weight", `น้ำหนักเริ่มต้น (${unitName()})`, p.kg, 20, 400)}</div>
 ${toggle("split", "ฝึกเวท 4 วันต่อสัปดาห์ (Upper / Lower)", fourDays(12, p))}
 <small>เลือก Upper/Lower เมื่อเคยฝึกสม่ำเสมอ ฟื้นตัวดี และไม่มีอาการเจ็บ หากยังไม่พร้อมใช้ A/B 3 วันต่อไป</small>
 ${toggle("easy", "โหมดเบา · 1 เซ็ตต่อท่า", p.easy)}
 <button class="primary wide">บันทึกแผน</button></form>
 ${hasCloud ? btn("account", icon("user-round") + (account.who ? " บัญชีและ Cloud Sync · " + esc(account.who.email) : " เข้าบัญชีเพื่อใช้ Cloud Sync"), "wide") : ""}
 ${btn("data", icon("shield-check") + " ข้อมูลส่วนตัวและสำรองไฟล์", "wide")}
 ${btn("photos", icon("camera") + " ภาพติดตามส่วนตัว", "wide")}
 ${btn("report", icon("circle-help") + " แจ้งปัญหาหรือถามเรา", "wide")}
 <p id="offlineState">${ready ? "พร้อมใช้ออฟไลน์ในเบราว์เซอร์นี้" : "ยังไม่ยืนยันการเก็บไฟล์ออฟไลน์ เปิดออนไลน์และรอเครื่องหมายถูก"}</p><div id="pack"></div><details><summary>ติดตั้งและใช้ออฟไลน์</summary><p>iPhone เปิดด้วย Safari แล้วแตะแชร์ → เพิ่มไปยังหน้าจอโฮม บน Mac ใช้ File → Add to Dock เมื่อรองรับ เปิดจากไอคอนครั้งแรกขณะออนไลน์ รอจนขึ้น “ออฟไลน์ได้” ก่อนออกจากเครือข่าย</p><p>แอปที่ติดตั้งอาจใช้ที่เก็บแยกจากแท็บเดิม ย้ายข้อมูลด้วยไฟล์สำรอง เบราว์เซอร์อาจคืนพื้นที่เมื่อเครื่องเต็ม</p></details>`,
  );
  void showPack();
}
async function showPack() {
  const box = $("#pack"),
    done = await hasPack();
  if (box?.isConnected)
    box.innerHTML = done ? "<p>กล้องนับครั้งใช้ออฟไลน์ได้แล้ว</p>" : btn("pack", icon("download") + " เก็บกล้องไว้ใช้ออฟไลน์ · 23 MB", "wide flat");
}
let lastError = "";
const noteError = (e) => (lastError = String(e?.message || e || "").slice(0, 200));
window.addEventListener("error", (e) => noteError(e.error || e.message));
window.addEventListener("unhandledrejection", (e) => noteError(e.reason));
// The person sees this text before choosing to send it. It holds nothing from the log.
async function deviceNote() {
  const shell = (await caches?.keys().catch(() => []))?.find((x) => x.includes("-shell-"))?.split("-").at(-1);
  return [`Version: ${shell || "online"}`, `Page: ${["home", "program", "moves", "food", "stats"][page]} ${english ? "en" : "th"}`, `Browser: ${navigator.userAgent}`, lastError && `Error: ${lastError}`].filter(Boolean).join("\n");
}
async function report() {
  const note = await deviceNote();
  modal(
    "แจ้งปัญหาหรือถามเรา",
    `<p>บอกสั้น ๆ ว่ากดอะไร แล้วเกิดอะไรขึ้น ภาพหน้าจอช่วยได้มาก</p>
 <p>อีเมล <b>${email}</b></p>
 <label>ข้อมูลเครื่องที่ช่วยให้แก้ได้เร็วขึ้น<textarea id="deviceNote" readonly rows="5">${esc(note)}</textarea></label>
 <small>ไม่มีประวัติฝึกหรือข้อมูลสุขภาพในข้อความนี้ และจะไม่ถูกส่งจนกว่าคุณจะส่งเอง</small>
 ${btn("copyNote", "คัดลอกข้อมูลเครื่อง", "wide outline")}
 ${!english && lineChat ? btn("lineChat", "แชตใน LINE", "wide outline") + "<small>ใน LINE ระบบอัตโนมัติจะตอบก่อน และขอคุยกับคนได้ กรุณาอย่าส่งข้อมูลสุขภาพหรือรหัสผ่าน</small>" : ""}
 ${btn("sendReport", "เขียนอีเมล", "primary wide")}`,
  );
}
// Free and Pro. While Pro is not on sale isPro() is always true and none of this shows.
const proWhy = {
  week: "Week 2 เป็นต้นไปอยู่ใน Pro ฝึก Week 1 ซ้ำได้ฟรีเสมอ",
  move: "ท่านี้อยู่ในคลัง 84 ท่าของ Pro",
  swap: "Pro เลือกท่าแทนได้ทุกท่าที่เหมาะกับอุปกรณ์",
  camera: "ใช้กล้องนับครั้งฟรีครบ 3 เซ็ตแล้ว นับเองได้ตามปกติ",
  scan: "สแกนรูปฟรีครบ 3 ครั้งในสัปดาห์นี้แล้ว เลือกเมนูเองหรือกรอกจากฉลากได้ตามปกติ",
  food: "แบบฟรีดูมื้อของวันนี้ได้หนึ่งวัน Pro เห็นครบ 7 วันและทุกเมนู",
  stats: "กราฟเต็ม 12 สัปดาห์อยู่ใน Pro ประวัติทั้งหมดยังดูและส่งออกได้ฟรี",
  sync: "Cloud Sync อยู่ใน Pro ข้อมูลในเครื่องยังใช้ได้ครบ",
};
const consent = 'กดต่อถือว่ายอมรับ<a href="./terms.html" target="_blank" rel="noopener">เงื่อนไข</a>และ<a href="./privacy.html" target="_blank" rel="noopener">นโยบายความเป็นส่วนตัว</a>';
function signInForm() {
  return `<form id="signInForm">${toggle("syncConsent", "ยินยอมให้คัดลอกข้อมูลการฝึก อาหาร และร่างกายของฉันไปที่บัญชี", false)}
 <p><small>${consent} รูปภาพไม่ถูกส่ง</small></p>
 ${btn("google", "เข้าด้วย Google", "outline wide")}
 <label>หรือใช้อีเมล<input id="signEmail" type="email" autocomplete="email" inputmode="email" maxlength="254" required></label>
 <button class="primary wide">ส่งลิงก์เข้าระบบ</button></form>`;
}
function upgrade(why) {
  modal(
    "Athlete Lab Pro",
    `<p>${proWhy[why] || "ครบทั้ง 12 สัปดาห์ และทุกเครื่องของคุณ"}</p>
 <ul class="proList"><li>ครบ 12 สัปดาห์ และกราฟความก้าวหน้า</li><li>ทั้ง 84 ท่า และเปลี่ยนท่าได้ทันที</li><li>กล้องนับครั้งและสแกนรูปไม่จำกัด</li><li>แผนอาหาร 7 วัน ทั้ง Global และ Thai</li><li>Cloud Sync ระหว่างเครื่อง</li></ul>
 ${account.who ? `<div class="buyList">${[["monthly", "รายเดือน", "$9.99 / เดือน", ""], ["yearly", "รายปี", "$59 / ปี", "ประหยัด 50%"], ["lifetime", "Lifetime", "$119 ครั้งเดียว", "ราคาเปิดตัว"]].map(([k, name, price, tag]) => btn("buy:" + k, `<span class="grow">${name}${tag ? ` <em>${tag}</em>` : ""}</span><b>${price}</b>`, k === "yearly" ? "primary wide" : "outline wide")).join("")}</div>
 <small>ยกเลิกได้ทุกเมื่อ คืนเงินเต็มจำนวนภายใน 14 วัน หน้าชำระเงินเปิดในแท็บใหม่ จ่ายแล้วกลับมาที่แอปได้เลย</small>${btn("checkPro", "จ่ายแล้ว · ตรวจอีกครั้ง", "flat wide")}` : `<h3>เข้าบัญชีก่อน เพื่อให้ Pro ตามไปทุกเครื่อง</h3>${signInForm()}`}
 ${why === "week" ? btn("repeatWeek", "ฝึก Week 1 อีกครั้ง", "flat wide") : ""}`,
  );
}
const needPro = (why) => !account.isPro() && (upgrade(why), true);
const syncWords = () => {
  const n = account.waiting();
  return {
    busy: "กำลังซิงค์…",
    done: "ซิงค์ครบแล้ว",
    offline: n ? `ออฟไลน์ · รอส่ง ${n} รายการ` : "ออฟไลน์ · จะซิงค์เมื่อมีอินเทอร์เน็ต",
    failed: n ? `ยังส่งไม่ได้ · รอส่ง ${n} รายการ จะลองใหม่เอง` : "ยังซิงค์ไม่ได้ จะลองใหม่เอง",
    free: "Cloud Sync อยู่ใน Pro ข้อมูลยังอยู่ในเครื่องนี้",
  }[account.state] || "";
};
function accountPage() {
  modal(
    "บัญชีและ Cloud Sync",
    !account.who
      ? `<p>ไม่บังคับ ใช้แอปแบบไม่มีบัญชีได้ต่อไป เข้าบัญชีเพื่อให้ประวัติฝึก อาหาร และน้ำหนักตามไปทุกเครื่อง ข้อมูลที่มีอยู่จะถูกรวม ไม่ถูกแทนที่</p>${signInForm()}`
      : account.stranger()
        ? `<p>ประวัติในเครื่องนี้เคยซิงค์กับอีกบัญชีหนึ่ง ยังไม่มีอะไรถูกส่งเข้า <b>${esc(account.who.email)}</b></p><p>ถ้ารวม ประวัติทั้งหมดในเครื่องจะถูกเพิ่มเข้าบัญชีนี้</p>${btn("joinData", "รวมเข้าบัญชีนี้", "outline wide")}${btn("signOut", "ออกจากบัญชี", "primary wide")}`
        : `<p><b>${esc(account.who.email)}</b>${selling ? ` · ${account.isPro() ? "Pro" : "Free"}` : ""}</p><p id="syncState" role="status" data-pro="${account.isPro()}">${syncWords()}</p>
 ${account.isPro() ? btn("syncNow", icon("refresh-cw") + " ซิงค์ตอนนี้", "outline wide") : ""}
 ${selling && !account.isPro() ? btn("upgrade", "อัปเกรดเป็น Pro", "primary wide") : ""}
 ${portal ? btn("billing", "Manage Billing · จัดการการชำระเงิน", "wide") : ""}
 ${btn("signOut", "ออกจากบัญชี", "wide")}
 <small class="block">ซิงค์โปรไฟล์ ประวัติฝึก คาร์ดิโอ อาหาร และน้ำหนัก ไม่รวมรูป ไฟล์ชีพจร และการฝึกที่ยังไม่จบ${locked() ? " รหัสที่ตั้งไว้เข้ารหัสเฉพาะข้อมูลในเครื่องนี้" : ""}</small>
 ${btn("dropAccount", "ลบบัญชีและข้อมูลที่ซิงค์", "danger wide")}`,
  );
}
const passwordField = (name, label) =>
  `<label>${label}<input type="password" autocomplete="off" id="${name}" minlength="10" maxlength="256" required></label>`;
function dataSettings() {
  modal(
    "ข้อมูลของฉัน",
    `<p>${account.who ? "ข้อมูลอยู่ในเบราว์เซอร์นี้ และคัดลอกไปที่บัญชีของคุณ รูปภาพไม่ถูกส่ง" : "ข้อมูลอยู่ใน IndexedDB ของเบราว์เซอร์นี้ ไม่มีการส่งรูป อาหาร หรือประวัติไปยังเซิร์ฟเวอร์"}</p>
 <p>เว็บในโดเมนเดียวกันใช้พื้นที่จัดเก็บร่วมกัน แนะนำให้ตั้งรหัสผ่านก่อนบันทึกข้อมูลสำคัญ เก็บไฟล์สำรองไว้ในพื้นที่ส่วนตัว</p>
 ${locked() ? btn("lock", icon("lock-keyhole") + " เข้ารหัสแล้ว · ล็อกทันที", "wide") : btn("protect", "ตั้งรหัสเข้ารหัสข้อมูล", "wide")}
 ${btn("export", icon("download") + " ส่งออก " + (locked() ? "ไฟล์เข้ารหัส" : "JSON แบบอ่านได้"), "wide")}
 <p>${lastBackup() ? "สำรองล่าสุด " + when(lastBackup()) : "ยังไม่เคยสำรองบนเครื่องนี้"}</p><p id="kept"></p>
 <p>ไฟล์รวมรูปและประวัติทั้งหมด การนำเข้าจะแทนข้อมูลเดิมหลังยืนยัน และใช้การตั้งค่ารหัสของเครื่องปลายทาง</p>
 <label>นำเข้าไฟล์สำรอง<input id="backup" type="file" accept=".json,application/json"></label>
 ${btn("reset", "ลบข้อมูลทั้งหมด", "danger wide")}`,
  );
  const line = $("#kept");
  void isKept().then((kept) => {
    line.textContent = kept ? "เบราว์เซอร์รับไว้แล้วว่าจะไม่ลบข้อมูลนี้เองเมื่อพื้นที่เต็ม" : "เบราว์เซอร์อาจลบข้อมูลนี้เองเมื่อพื้นที่เต็มหรือไม่ได้เปิดนาน ควรสำรองไฟล์ไว้เสมอ";
  });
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
let scanning = null, pendingReview = null, setReview = null;
function scan(requested="air",trial=false) {
 const a=db.active;
 const id=tracks[requested]?requested:"air";
 const linked=!!(a?.since&&page===0&&a.part==="sets"&&a.restEnd===null&&a.list[a.index]===id&&$("#setForm"));
 const guide=scanGuide[tracks[id]],plan=dose(a?.week||w,a?.easy??db.profile.easy,a?a.starter:starter());
 const goal=trial?5:Number(plan.reps.split("–")[0]);
 const list=Object.keys(tracks).map(k=>[k,exercises[k][0]]);
 modal(trial?"ลองสควอต 5 ครั้ง":"On-Device Camera Guide",
   `<div class="scanPanel">${trial?"":linked?'<b>'+exercises[id][0]+' • เซ็ต '+(count(a)+1)+'</b>':select("scanChoice","เลือกท่าที่จะนับ",list,id)}
    <p>${guide[1]} ลองช้า ๆ แบบไม่ถือของก่อน</p>${trial?doctorNote():""}
    ${linked&&loadType(id)!=="body"?`<div class="scanWeight">${input("scanKg",unitName(),$("#kg").value,0,shown(500),.01,true)}<small>${loadLabel[loadType(id)]}<b id="scanLoad"></b></small></div>`:""}
    <div class="camera" hidden><video playsinline muted></video><canvas></canvas></div>
    <div id="range" aria-hidden="true" hidden><i></i></div>
    <div class="counterRow">${ico('repDown','minus','ลดหนึ่งครั้ง')}<div><output id="repCount">0</output><small> ครั้ง${both(id)?" / ข้าง":""}</small></div>${ico('repUp','plus','เพิ่มหนึ่งครั้ง')}</div>
    <small id="scanTiming"></small><div id="repBars" aria-hidden="true"></div>
    <div id="formReview"></div>
    <output id="angle">ยังไม่ได้เปิดกล้อง · กด + หรือ − เพื่อนับเอง</output>
    ${db.voice.muted&&!trial?"<small>โค้ชปิดเสียงอยู่ · เปิดจากไอคอนลำโพงก่อนเริ่มสแกน</small>":toggle("repTone","เสียงสั้นเมื่อกล้องนับได้ 1 ครั้ง",db.voice.repTone!==false)}
    ${btn("camera",trial&&!agreed()?"อ่านแล้ว รับทราบ · เปิดกล้อง":"เปิดกล้องในเครื่อง","primary wide",'id="camButton"')}
    ${trial?`<input type="hidden" id="scanTarget" value="${goal}">`:`<div class="row">${input("scanTarget","เป้าครั้ง",goal,1,99,1,true)}${btn("zeroReps","นับใหม่","grow flat")}</div>`}
    ${linked?(both(id)?"<p>สลับฝั่งแล้วตรวจว่าครบทั้งสองข้าง ใช้จำนวนต่อข้างที่ทำได้ทั้งสองฝั่ง</p>":toggle("autoSave","ครบเป้าแล้วบันทึกและพักอัตโนมัติ",false)+'<small id="scanAdvice"></small>')+btn("applyReps","ใช้จำนวนนี้ในเซ็ต","wide outline"):""}
    <small>${guide[2]} → ${guide[3]} → ${guide[4]} • ไม่ต้องฝืนช่วงข้อเพื่อให้เครื่องนับ</small>
    <p>วัดแนวข้อ 2 มิติเท่าที่เห็น มุมกล้อง แสง เสื้อผ้า และการบังตัวทำให้นับพลาดได้ ระบบตรวจได้เฉพาะบางจุด ไม่วินิจฉัยหรือยืนยันความปลอดภัย</p>
    <small>${onDevice}</small><small>ปิดกล้องเมื่อปิดหน้าต่างหรือสลับแอป หากรู้สึกเจ็บให้หยุดทันที</small>
    <details><summary>ตรวจด้วยตัวเอง</summary>
    ${toggle("position",exercises[id][3],false)}${toggle("caution","หลีกเลี่ยงการ"+exercises[id][4],false)}${toggle("control","คุมความเร็วและหายใจได้ ไม่เจ็บ",false)}
    ${btn("move:"+id,"ดูตัวอย่าง "+exercises[id][0],"wide")}</details></div>`);
 pendingReview=null;
 scanning={id,trial,reps:[],shorts:0,faults:{},total:0,linked,canAuto:false,handle:$("#repCount"),spokeAt:0,reached:false};
 if(linked)syncScanLoad();
}
function trialDone(){
 modal("ลองกล้องแล้ว",`<div class="trialDone"><b>5</b><h3>กล้องนับครบ 5 ครั้ง</h3><p>ตรงกับที่คุณทำไหม ถ้าไม่ตรง ลองเพิ่มแสง หรือขยับให้เห็นตั้งแต่ไหล่ถึงเท้า</p><p>ตอนฝึกตามแผน กล้องนับแบบนี้ได้ ${Object.keys(tracks).length} ท่า</p>${btn("close","ไปดูแผนฝึกวันนี้","primary wide")}${btn("try","ลองอีกครั้ง","wide")}</div>`);
 coach("counted",true);
}
function syncScanLoad(){
 if(!scanning?.linked||!$("#kg"))return;
 const id=scanning.id,field=$("#scanKg"),kg=$("#kg");
 if(field){
   if(kg.value!==field.value){
      kg.value=field.value;
      kg.dispatchEvent(new Event("input",{bubbles:true}));
   }
   $("#scanLoad").textContent=kg.value?weightNote(id,weightOf("kg",db.profile.barMass),db.profile.barMass):"";
 }
 const opt=$("#autoSave");
 if(!opt)return;
 scanning.canAuto=kg.value!==""&&kg.checkValidity()&&validWeight(id,weightOf("kg",db.profile.barMass));
 opt.disabled=!scanning.canAuto;
 if(opt.disabled)opt.checked=false;
 $("#scanAdvice").textContent=opt.disabled?"กรอกน้ำหนักที่ใช้ให้ถูกต้องก่อนเปิดบันทึกอัตโนมัติ":"เก็บจำนวนครั้ง มุมข้อและจังหวะเฉลี่ยในเครื่อง เว้น RIR ไว้ให้แก้หลังเซ็ตได้";
}
function updateReps(change,automatic=false) {
 const s=scanning;
 if(!s||!s.handle.isConnected)return;
 if(automatic&&!s.trial&&!s.spent){s.spent=true;account.spend("camera")} // A free camera set is used up by its first counted rep.
 s.total=Math.min(999,Math.max(0,s.total+change));
 s.handle.textContent=s.total;
 const target=$("#scanTarget");
 const hit=target.checkValidity()&&s.total>=Number(target.value);
 const first=hit&&!s.reached;
 s.reached=hit;
 if(!automatic||!first)return;
 if(s.trial)return trialDone();
 if(s.canAuto&&$("#autoSave")?.checked&&db.active?.since&&db.active.list[db.active.index]===s.id&&s.total===Number(target.value)&&!busy){
    const total=s.total;
    if(s.motion)db.active.measurement=s.motion;
    const seen=reviewOf(s),camera=s.reps.length;
    busy=true;
    close();
    pendingReview=seen.length&&camera?seen:null;
    $("#reps").value=total;
    addSet(true).catch(()=>toast("บันทึกอัตโนมัติไม่ได้ ตรวจข้อมูลอีกครั้ง")).finally(()=>{busy=false});
 }else {
    coach("counted",true);
    $("#angle").textContent="ถึงเป้าแล้ว · ตรวจจำนวนก่อนบันทึก";
 }
}
const reviewList=lines=>`<ul class="review">${lines.map(x=>`<li>${x}</li>`).join("")}</ul>`;
const reviewOf=s=>reviewReps(s.id,s.reps,s.shorts,s.faults);
function showMotion(s,live){
 const bar=$("#range");
 bar.hidden=live.at===null;
 if(live.at!==null){bar.firstElementChild.style.width=live.at*80+"%";bar.classList.toggle("hit",live.at>=1)}
 if(live.short){s.shorts++;$("#scanTiming").textContent="ขยับถึง "+live.short+"% ของระยะนับ ครั้งนี้ยังไม่นับ"}
 if(live.fault)s.faults[live.fault]=(s.faults[live.fault]||0)+1;
 if(live.rep){
   s.reps.push(live.rep);
   $("#repBars").innerHTML=s.reps.slice(-20).map(r=>`<i style="height:${Math.round(Math.min(1.5,r.reach)/1.5*100)}%"></i>`).join("");
 }
 if(live.rep||live.short||live.fault)$("#formReview").innerHTML="<b>จากกล้อง</b>"+reviewList(reviewOf(s));
}
function scanEvent(event) {
 const s=scanning;
 if(!s||!s.handle.isConnected)return;
 if(event.live){showMotion(s,event.live);return;}
 if(event.rep){
   if(s.total>=999)return;
   if((s.trial||!db.voice.muted)&&$("#repTone")?.checked&&!repFeedback())$("#repTone").checked=false;
   s.motion=addCycle(s.motion,event.cycle);
   const last=s.reps.at(-1),t=last&&tempo(s.id,last);
   if(s.motion||t){
     $("#scanTiming").textContent=(t?`ผ่อน ${t.lower} · ค้าง ${t.hold} · ออกแรง ${t.lift} วินาที`:"")+(!s.motion?"":" · เฉลี่ย "+(s.motion.seconds/s.motion.cycles).toFixed(1)+" วินาทีต่อรอบ · "+s.motion.minAngle+"–"+s.motion.maxAngle+"°");
   }
   updateReps(1,true);
 }
 else if(event.cue&&(!s.spokeAt||Date.now()-s.spokeAt>4500)){
    coach(event.cue,true);
    s.spokeAt=Date.now();
 }
}
function validWeight(id,kg){
 return loadType(id)==="body"?kg===0:loadType(id)==="bar"?kg>=(db.profile.barMass||.01):kg>0;
}
// A usual gym step in the unit on screen, as kilograms.
const usual=(lb,kg)=>db.profile.unit==="lb"?toKg(lb):kg;
function increment(id){
 return (loadType(id)==="bar"?db.profile.plateStep&&2*db.profile.plateStep:db.profile.dumbStep)||usual(5,2.5);
}
function weightBlock(id,week,easy,active=false){
 const type=loadType(id),step=increment(id);
 const {text,previous,next}=loadAdvice(id,db.log,week,easy,step,db.active?db.active.starter:starter());
 return `<div class="weightHelp"><small>${loadLabel[type]}</small>
 ${active&&type!=="body"?'<output id="weightDetail"></output>':""}
 ${previous?`<small>ครั้งก่อน ${previous.reps} ครั้ง × ${load(previous.kg)} · RIR ${previous.rir??"ยังไม่ระบุ"}</small>`:""}
 ${active&&type!=="body"?`<div class="row adjust">${previous?.kg?btn("useKg:"+previous.kg,"ใช้เดิม "+shown(previous.kg),"compact"):""}${next?btn("useKg:"+next,"ลอง "+shown(next),"compact"):""}${btn("loadSettings","ตั้งน้ำหนัก","link")}</div>`:""}
 <details ${!active?"open":""}><summary>ควรใช้น้ำหนักเท่าไร</summary><p>${text}</p>
 <small>เพิ่มเมื่อทำครบช่วงบนด้วยฟอร์มดีและเหลือแรงมากกว่าเป้า 2 ครั้งฝึกติดกันเท่านั้น ไม่มีการประเมินจากรูปหรือการลองยกสูงสุด</small></details></div>`
}
function refreshWeight(){
 const kg=$("#kg"),detail=$("#weightDetail"),a=db.active;
 if(!kg||!a)return;
 const id=a.list[a.index],n=weightOf("kg",db.profile.barMass);
 if(detail)detail.textContent=kg.value?weightNote(id,n,db.profile.barMass):"";
 kg.setCustomValidity(kg.value&&!validWeight(id,n)?(loadType(id)==="body"?"กรอก 0 สำหรับน้ำหนักตัว":"กรอกน้ำหนักที่ยกจริง รวมบาร์เมื่อใช้บาร์เบล"):"");
}
function loadSettings(){
 const field=(id,label,max)=>input(id,label,shown(db.profile[id]),.1,shown(max),.01);
 modal("ตั้งน้ำหนักอุปกรณ์",`${unitPicker()}<form id="loadForm">
 ${field("barMass",`บาร์เปล่า รวมตัวล็อก (${unitName()})`,100)}
 ${field("plateStep",`แผ่นเล็กสุดต่อข้าง (${unitName()})`,50)}
 ${field("dumbStep",`ขั้นน้ำหนักดัมบ์เบลต่อลูก (${unitName()})`,50)}
 <p>ดูเลขที่อุปกรณ์จริง เว้นว่างถ้าไม่ทราบ ติดแผ่นสองด้านเท่ากันและล็อกให้แน่น</p>
 <button class="wide primary">บันทึก</button></form>`);
}
function editLogged(i) {
 const s=db.active?.sets[i];if(!s)return;
 modal("ตรวจเซ็ต",`<h3>${exercises[s.id][0]}</h3>
 <form id="editSet" data-index="${i}"><div class="fields">${input("fixReps","ครั้ง",s.reps,1,999,1,true)}${weightInput("fixKg",unitName(),s.kg,0,500,.01,true)}${input("fixRir","RIR",s.rir,0,10,1,false)}</div>
 <small>${loadLabel[loadType(s.id)]} · หากไม่ทราบ RIR ให้เว้นว่าง</small>
 ${toggle("fixFlag","แจ้งว่าเจ็บหรือฟอร์มหลุด",!!s.flag)}
 <button class="wide primary">บันทึกที่แก้ไข</button></form>`)
}
function planOptions() {
  modal(
    "ปรับความหนัก",
    `<p>ถ้ายังล้าหรือกลับมาฝึกใหม่ ลดเหลือ 1 เซ็ตต่อท่า เหลือแรงอย่างน้อย 3 ครั้ง ถ้าเจ็บหรือไม่สบายให้พัก</p>${btn("level:easy", "เบา · 1 เซ็ต", "wide")}${btn("level:normal", `ตามโปรแกรม · ${dose(w, false, starter()).sets} เซ็ต`, "wide")}${btn("checkin", "บันทึกความพร้อม", "wide flat")}`,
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
function saveFile(blob, name) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function download() {
  saveFile(new Blob([JSON.stringify(await pack(db))], { type: "application/json" }), "athlete-lab-" + dayKey() + ".json");
  backedUp();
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
  agree();
  keepData();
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
      case "signInForm": {
        const address = val("signEmail").trim();
        if (!$("#syncConsent").checked) {
          toast("เปิดสวิตช์ยินยอมก่อนเข้าบัญชี");
          break;
        }
        try {
          await account.link(address);
        } catch (e) {
          toast(e?.status === 429 ? "ขอลิงก์ถี่เกินไป รอ 1 นาทีแล้วลองใหม่" : "ส่งอีเมลไม่ได้ ตรวจที่อยู่และอินเทอร์เน็ตแล้วลองใหม่");
          break;
        }
        modal("เช็กอีเมลของคุณ", `<p>ส่งไปที่ <b>${esc(address)}</b></p><p>กดลิงก์ในเครื่องนี้ หรือกรอกรหัสจากอีเมล</p><form id="codeForm" data-email="${esc(address)}"><label>รหัสจากอีเมล<input id="signCode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required></label><button class="primary wide">เข้าบัญชี</button></form>`);
        break;
      }
      case "codeForm":
        try {
          await account.code(e.target.dataset.email, val("signCode"));
        } catch {
          toast("รหัสไม่ถูกต้องหรือหมดอายุ ขอใหม่ได้");
          break;
        }
        accountPage();
        void account.sync();
        break;
      case "protectForm":
        if (val("pass") !== val("pass2")) return toast("รหัสไม่ตรงกัน");
        await protect(val("pass"));
        if ((await persist()) !== false) dataSettings();
        break;
      case "backupPass":
        previewBackup(await unpack(backup, val("pass")));
        break;
      case "goalForm": {
        const fromStart = newcomer;
        db.profile = withSetup(new FormData(e.target));
        newcomer = false;
        greet();
        keepData();
        await persist();
        today();
        nav(0);
        toast(fromStart ? "จัดแผนให้แล้ว เริ่มวันนี้ได้เลย" : "ปรับแผนตามเป้าหมายแล้ว");
        break;
      }
      case "profileForm": {
        const anchor = val("anchor");
        if (new Date(anchor + "T12:00").getDay() !== 1)
          return toast("เลือกวันจันทร์เป็นวันเริ่มต้น");
        if (anchor !== db.profile.anchor) delete db.profile.first;
        db.profile = {
          ...db.profile,
          anchor,
          kg: weightOf("weight"),
          age: number("age"),
          ...($("#split").checked !== fourDays(12, db.profile) ? { split: $("#split").checked, days: $("#split").checked ? 4 : 3 } : {}),
          easy: $("#easy").checked,
          onboard: true,
        };
        await persist();
        today();
        nav(0);
        break;
      }
      case "editSet":{
        const s=db.active?.sets[Number(e.target.dataset.index)];
        if(!s)return;
        const kg=weightOf("fixKg",s.bar??db.profile.barMass);
        if(s.bar?kg<s.bar:!validWeight(s.id,kg))return toast("ตรวจน้ำหนักอีกครั้ง");
        Object.assign(s,{reps:number("fixReps"),kg,rir:number("fixRir"),checked:!$("#fixFlag").checked});
        if($("#fixFlag").checked)s.flag=true;else delete s.flag;
        if(s===db.active.sets.at(-1)&&db.active.restEnd!==null)db.active.draft=[String(s.reps),String(shown(s.kg)),db.active.draft[2]];
        await persist();close();render();break;
      }
      case "loadForm":
        for(const key of ["barMass","plateStep","dumbStep"]){
          if(!val(key))delete db.profile[key];
          else db.profile[key]=weightOf(key);
        }
        await persist();close();render();break;
      case "bulkForm":{
        const p=bulkDraft();
        if(p.planBase&&!isAdult(p))return toast("คำนวณเป้าเฉพาะผู้ใหญ่ เว้นช่องพลังงานว่างได้");
        db.profile=p;
        await persist();close();render();break;
      }
      case "weighForm":
        saveWeight(weightOf("weighKg"));
        await persist();close();render();toast("บันทึกน้ำหนักวันนี้แล้ว");break;
      case "labelForm":{
        const labelKcal=number("labelKcal"),labelProtein=number("labelProtein");
        if(labelProtein*4>labelKcal+5)return toast("ตรวจหน่วยโปรตีนและพลังงานให้ตรงกับปริมาณที่กิน");
        db.meals.push({date:dayKey(),labelKcal,labelProtein});reopenDay();
        await persist();close();render();toast("บันทึกมื้อจากฉลากแล้ว");break;
      }
      case "portionForm":
        reopenDay();
        db.meals.push(mealInput());
        await persist();close();render();toast("บันทึกมื้อวันนี้ในเครื่องแล้ว");break;
      case "setForm":
        await addSet();
        break;
      case "manualForm": {
        const opened=Number(e.target.dataset.opened);
        const t=new Date(val("at")).getTime();
        await collectHR([
          hr.parse({
            at:Math.floor(opened/1000)*1000===t?opened:t,
            bpm: number("bpm"),
            source: "manual",
          }),
        ]);
        break;
      }
      case "checkForm": {
        if (!val("talk") || !val("energy") || !val("hunger"))
          return toast("เลือกระดับการพูด แรง และความหิวให้ครบ");
        const x = {
          date: dayKey(),
          talk: val("talk"),
          effort: number("effort"),
          energy: val("energy"),
          hunger: val("hunger"),
          kg: weightOf("weight"),
        };
        db.checks = db.checks.filter((y) => y.date !== x.date).concat(x);saveWeight(x.kg);
        await persist();
        close();
        render();
        if (x.effort >= 8 || x.talk === "hard")
          modal(
            "ผ่อนแรงและพัก",
            `<p>พักก่อนถ้ายังหอบ ครั้งหน้าลองโหมดเบา 1 เซ็ตต่อท่า แล้วปรับกลับเมื่อพร้อม</p><p>${stopInfo}</p>${db.profile.easy ? "" : btn("level:easy", "ใช้โหมดเบาครั้งหน้า", "primary wide")}${btn("close", db.profile.easy ? "รับทราบ" : "ใช้แผนเดิม", "wide")}`,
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
 const goal=e.target.closest("#goalForm");
 if(goal){if(e.target.name==="unit")setupUnit(goal);showSetup();return;}
 if(e.target.closest("#bulkForm")){displayBulk();return;}
 if(e.target.closest("#portionForm")){displayEstimate();return;}
 if(e.target.id==="scanKg"){syncScanLoad();return;}
 if(e.target.id==="find"){
   const term=e.target.value.trim().toLowerCase();
   let seen=0;
   for(const item of document.querySelectorAll(".catalog .move")){
     item.hidden=!item.textContent.toLowerCase().includes(term);
     if(!item.hidden)seen++;
   }
   $("#emptySearch").hidden=seen>0;return;
 }
  if (e.target.id === "frame") {
    const f = e.target,
      up = Number(f.value) >= Number(f.dataset.last || 0);
    stopDemo();
    if (filmed(focusMove)) seekClip(Number(f.value) / 100);
    else frame(Number(f.value) / 100, up);

    return;
  }
  const a = db?.active;
  if (a && e.target.closest("#setForm")) {
    refreshWeight();
    a.flag=!!$("#flag")?.checked;
    a.draft = ["reps", "kg", "rir"].map((id) =>
      /^\d{0,4}(?:\.\d{0,2})?$/.test(val(id)) ? val(id) : "",
    );
    persist();
  }
});
document.addEventListener("change", async (e) => {
  if(e.target.closest("#bulkForm")){displayBulk();return;}
 if(e.target.id==="reportMove"){
   progressMove=e.target.value;
   $("#trend").innerHTML=exerciseTrend();
   $("#reportMove")?.focus({preventScroll:true});return;
 }
 if(e.target.id==="scanKg"){syncScanLoad();return;}
 if(e.target.id==="repTone"){
   db.voice.repTone=e.target.checked;if(e.target.checked)unlockTone();void persist();return;
 }
 if(e.target.id==="scanChoice"){scan(e.target.value);return;}
  if(e.target.id==="dishId"){displayEstimate();return;}
  const f = e.target.files?.[0];
  if (!f) return;
  try {
    if (e.target.id === "matchFile")await matchFile(f);
    if (e.target.id === "csvFile" && f.name.toLowerCase().endsWith(".json")) {
      previewHealth = null;
      const preview = $("#preview");
      preview.innerHTML = "";
      if (f.size > 5000000) throw Error();
      const read = parseHealth(await f.text());
      if (!preview.isConnected) return;
      previewHealth = read;
      preview.innerHTML = `<p>${Object.keys(read.metrics).map((k) => healthInfo[k][0]).join(", ") || "ไม่มีค่ารายวัน"}</p>
 <p>${read.workouts.length} Workout · ${read.pulse.length} ค่า BPM · ส่งออก ${when(read.at)}</p>${btn("saveHealth", "นำเข้าข้อมูลนี้", "wide primary")}`;
    }
    else if (e.target.id === "csvFile") {
      previewHR = null;
      $("#preview").innerHTML = "";
      if (f.size > 1000000 || !f.name.toLowerCase().endsWith(".csv"))
        throw Error();
      const preview=$("#preview");
      const request=Symbol();
      preview.request=request;
      const parsed=parseHR(await f.text());
      if (!preview.isConnected||preview.request!==request)return;
      previewHR=parsed;
      const observed=summarizePulse(parsed);
      const affected=[...db.log,...db.cardio,...[db.active||db.timer].filter(Boolean)].map(a=>[a,samplesBetween(parsed,a.start,a.end??Date.now()).length]).filter(([,n])=>n>0);
      $("#preview").innerHTML =
        `<p>${previewHR.length} ค่า · ${sampleTime(previewHR[0].at)} ถึง ${sampleTime(previewHR.at(-1).at)}</p>
        <p>${observed.min}–${observed.max} BPM · เฉลี่ย ${observed.avg} BPM</p>
        <small>${affected.length?"ตรงกับเวลาในสมุดฝึก "+affected.map(([a,n])=>titles[a.kind]+" ("+n+" ค่า)").join(", "):"ยังไม่มีการฝึกในสมุดตรงกับเวลานี้ ตรวจเขตเวลาและวันที่ก่อนยืนยัน"}</small>${btn("importHR", "นำเข้าการฝึกนี้", "wide primary")}`;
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
      case "card":
        await shareCard(Number(arg));
        break;
      case "cardShare":
        // Closing the share sheet is a choice, not an error.
        await navigator.share({ files: [sharing] }).catch((e) => e.name === "AbortError" || toast("แชร์ไม่ได้ กดบันทึกภาพแทน"));
        break;
      case "cardSave":
        saveFile(sharing, sharing.name);
        toast("บันทึกภาพแล้ว");
        break;
      case "export":
        await download();
        if ($(".backupCard")) {
          for (const card of document.querySelectorAll(".backupCard")) card.remove();
          toast("ดาวน์โหลดไฟล์สำรองแล้ว เก็บไว้ในที่ปลอดภัย");
        } else if ($("#kept")) dataSettings();
        break;
      case "later":
        remindLater();
        $(".backupCard")?.remove();
        break;
      case "report":
        await report();
        break;
      case "account":
        accountPage();
        break;
      case "upgrade":
        upgrade(arg);
        break;
      case "google":
        if (!$("#syncConsent").checked) {
          toast("เปิดสวิตช์ยินยอมก่อนเข้าบัญชี");
          break;
        }
        await account.google().catch(() => toast("เปิดหน้าเข้าระบบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่"));
        break;
      case "buy":
        window.open(account.buyUrl(arg), "_blank", "noopener");
        break;
      case "checkPro":
        await account.check().catch(() => {});
        if (!account.isPro()) {
          toast("ยังไม่เห็นการชำระเงิน บางครั้งใช้เวลาสักครู่ แล้วลองตรวจอีกครั้ง");
          break;
        }
        close();
        void account.sync();
        render();
        toast("เปิด Pro แล้ว");
        break;
      case "billing":
        window.open(portal, "_blank", "noopener");
        break;
      case "repeatWeek":
        close();
        db.profile.anchor = shift(dayKey(), -((new Date().getDay() + 6) % 7));
        delete db.profile.first;
        await persist();
        today();
        nav(0);
        break;
      case "syncNow":
        void account.sync();
        break;
      case "joinData":
        attach(db, account.who.id);
        await persist();
        accountPage();
        void account.sync();
        break;
      case "signOut":
        await account.signOut();
        close();
        toast("ออกจากบัญชีแล้ว ข้อมูลยังอยู่ในเครื่องนี้");
        break;
      case "dropAccount":
        modal("ลบบัญชี?", `<p>ลบบัญชีและทุกอย่างที่ซิงค์ไว้ กู้คืนไม่ได้ ประวัติในเครื่องนี้ยังอยู่</p>${selling ? "<p>ถ้ามี Pro แบบรายเดือนหรือรายปี ให้ยกเลิกที่ Manage Billing ก่อน การลบบัญชีไม่หยุดการเก็บเงิน</p>" : ""}${btn("doDropAccount", "ลบบัญชีถาวร", "danger wide")}${btn("close", "กลับ", "wide")}`);
        break;
      case "doDropAccount":
        try {
          await account.remove();
          delete db.sync;
          await persist();
          close();
          toast("ลบบัญชีแล้ว ข้อมูลยังอยู่ในเครื่องนี้");
        } catch {
          toast("ลบบัญชีไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่ หรืออีเมลหาเรา");
        }
        break;
      case "copyNote":
        await navigator.clipboard.writeText(val("deviceNote"));
        toast("คัดลอกแล้ว");
        break;
      case "lineChat":
        window.open(lineChat, "_blank", "noopener");
        break;
      case "sendReport":
        location.href = `mailto:${email}?subject=${encodeURIComponent("Athlete Lab")}&body=${encodeURIComponent("\n\n" + val("deviceNote"))}`;
        break;
      case "pack": {
        const box = $("#pack");
        box.innerHTML = "<p>กำลังโหลดกล้อง เปิดหน้านี้ไว้สักครู่…</p>";
        void savePack()
          .catch(() => toast("โหลดกล้องไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่"))
          .then(() => box.isConnected && showPack());
        break;
      }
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
          account.queue();
          backedUp(); // The file just read still holds all of it.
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
          localStorage.removeItem("athlete-lab-sync"); // Left by the retired phone link.
          if (account.who) await account.signOut(); // Clearing this device must not clear the account.
          await reset();
          forget();
          resetChannel?.postMessage("cleared");
          location.reload();
        } catch {
          busy = false;
          toast("ลบไม่ได้ โปรดปิดแท็บอื่นแล้วเปิดใหม่");
        }
        break;
      case "start": {
        if (w > 1 && needPro("week")) break;
        void loadCoach();
        const date = weekDate(d);
        modal(
          "ก่อนเริ่มฝึก",
          `<h3>${titles[currentKind()]} · Week ${pad(w)}</h3><p>${date === dayKey() ? "" : "กำลังเลือกแผนวันที่ " + short(date) + " แต่จะบันทึกตามเวลาที่ฝึกจริง "}${db.profile.place === "home" ? "ฝึกที่บ้าน · ตรวจพื้นที่และความมั่นคงของอุปกรณ์ก่อนเริ่ม" : "เช็กเวลาเปิดของฟิตเนสก่อนเดินทาง"}</p>${doctorNote()}<p>ใช้น้ำหนักเบาก่อน หายใจออกเมื่อออกแรง ไม่กลั้นหายใจ</p><p>${stopInfo}</p>
 ${toggle("startCoach",db.voice.name===studio?"US Coach · บอกเซ็ต พัก และท่าถัดไป":"เปิดเสียงโค้ชระหว่างฝึก",!db.voice.muted)}
 ${toggle("startAwake","ขอเปิดจอค้างขณะฝึก",!!db.voice.awake)}
 <small>ลองฟังผ่านหูฟังก่อนฝึก • iOS อาจหยุดเสียงเมื่อล็อกจอ</small>
 ${btn("previewStart",icon("play")+" ลองเสียงเตือนพัก","flat wide")}
 ${btn("begin", beginLabel(), "primary wide")}${btn("easy", "ปรับความหนัก", "wide flat")}`,
        );
        break;
      }
      case "solo":
        void loadCoach();
        modal("ฝึกท่าเดียว",`<h3>${exercises[arg][0]}</h3><p>${locations[db.profile.place]} · อุ่นร่างกายก่อนเสมอ การฝึกแยกจะลงประวัติแต่ไม่เพิ่มยอดโปรแกรมประจำสัปดาห์</p>${doctorNote()}
        ${toggle("startCoach","เปิดเสียงโค้ชระหว่างฝึก",!db.voice.muted)}
        ${toggle("startAwake","ขอเปิดจอค้างขณะฝึก",!!db.voice.awake)}
        <p>${stopInfo}</p>${btn("begin:"+arg,beginLabel(),"wide primary")}`);
        break;
      case "begin":
        await start(arg);
        break;
      case "pause":
        if (!t) break;
        if (t.since) {
          t.elapsed = elapsed(t);
          t.since = null;
          stopVoice();
        } else {
          t.since = Date.now();
          if(a && a.restEnd===null)coach(a.part==="sets"?a.list[a.index]:a.part,true);
        }
        syncLock();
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
      case "restTalk":
        if (arg !== "hard") {
          toast("เริ่มเมื่อคุณรู้สึกพร้อมเอง ยังเหนื่อยให้พักเพิ่มได้");
          break;
        }
        toast("พักเพิ่ม 30 วินาที แล้วลองพูดอีกครั้ง");
      // falls through
      case "moreRest":
        if (a?.restEnd) {
          a.restEnd += 30000;
          a.warnedAt=null;
          coach("plus",true);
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
        if (count(a)) return toast("มีเซ็ตในท่านี้แล้ว ข้ามไปท่าถัดไปได้");
        swapList(arg);
        break;
      }
      case "swapTo":
        if (arg !== alternatives(a.list[a.index], a.place, a.gear).find((k) => !a.list.includes(k)) && needPro("swap")) break;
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
        $(".categoryList .active")?.scrollIntoView({block:"nearest",inline:"center"});
        break;
      case "move":
        if (!coreMoves.has(arg) && !a && needPro("move")) break;
        move(arg);
        break;
      case "demo":
        if (animation) stopDemo();
        else animate();
        break;
      case "editSet": editLogged(n);break;
      case "step": {
        const way = Number(button.dataset.do.split(":")[2]),
          field = $("#" + arg),
          by = arg === "kg" ? shown(increment(a.list[a.index])) : 1;
        field.value = Math.max(Number(field.min), Math.min(Number(field.max), roundKg((number(arg) || 0) + way * by)));
        field.dispatchEvent(new Event("input", { bubbles: true }));
        break;
      }
      case "useKg":{
        if(!a||!$("#kg"))break;
        const x=shown(n);
        $("#kg").value=Math.max(0,Math.min(shown(500),x));
        $("#kg").dispatchEvent(new Event("input",{bubbles:true}));
        break;
      }
      case "loadSettings":loadSettings();break;
      case "unit":{
        const back=$("#loadForm")?loadSettings:profile, text=a?.draft[1], typed=!text?null:text===switched?.text?switched.kg:toKg(Number(text));
        db.profile.unit=arg;useUnit(arg);
        if(typed!=null)switched={text:a.draft[1]=String(shown(typed)),kg:typed};
        await persist();render();back();break;
      }
      case "repUp":updateReps(1);break;
      case "repDown":updateReps(-1);break;
      case "zeroReps":Object.assign(scanning,{motion:null,reps:[],shorts:0,faults:{}});$("#repBars").innerHTML=$("#formReview").innerHTML="";$("#scanTiming").textContent="";stopCamera("พร้อมเริ่มใหม่");updateReps(-999);break;
      case "applyReps":{
        if(!scanning?.linked||!scanning.total)return toast("ยังไม่มีครั้งที่นับได้");
        if(!a||a.part!=="sets"||a.list[a.index]!==scanning.id||a.restEnd!==null)return toast("เซ็ตนี้เปลี่ยนแล้ว");
        const value=scanning.total;
        if(scanning.motion)a.measurement=scanning.motion;else delete a.measurement;
        const seen=reviewOf(scanning),camera=scanning.reps.length;
        close();
        pendingReview=seen.length&&camera?seen:null;
        $("#reps").value=value;
        $("#reps").dispatchEvent(new Event("input",{bubbles:true}));
        $("#rir").focus();
        break;
      }
      case "scan":
        scan(arg);
        break;
      case "goal":
        modal("แผนของคุณ", goalForm());
        showSetup();
        break;
      case "setupStep":
        setupStep(n);
        break;
      case "skipSetup":
        close();
        if (!newcomer) break;
        newcomer = false;
        greet();
        await persist();
        nav(0);
        break;
      case "aim":
        db.profile = withAim(db.profile, arg);
        await persist();
        today();
        render();
        break;
      case "cuisine":
        db.profile.pack = arg;
        await persist();
        render();
        break;
      case "try":
        scan("air", true);
        break;
      case "camera":
        if(!scanning.trial&&!scanning.spent&&account.left("camera")<1){upgrade("camera");break}
        if(scanning.trial){agree();$(".scanPanel .doctorNote")?.remove()}
        if($("#repTone")?.checked&&!unlockTone()){
          $("#repTone").checked=false;toast("เครื่องนี้ไม่รองรับเสียงนับสั้น")
        }
        void startCamera(scanning.id,scanEvent);
        break;
      case "cameraOff":
        stopCamera();
        stopVoice();break;
      case "voice":
        void loadCoach();
        voiceOptions();
        break;
      case "mute":
        db.voice.muted = !db.voice.muted;
        if (db.voice.muted) stopVoice();
        else {
          void loadCoach();
          if (a?.since && a.restEnd === null) coach(a.part === "sets" ? a.list[a.index] : a.part, true);
        }
        await persist();
        render();
        toast(db.voice.muted ? "ปิดเสียงโค้ชแล้ว" : "เปิดเสียงโค้ชแล้ว ตั้งค่าได้ที่ไอคอนลำโพงด้านบน");
        break;
      case "retryTTS":
        refreshVoices();
        if (!voices.length) toast("ยังไม่พบเสียงอังกฤษในเครื่อง ใช้ US Coach ได้");
        break;
      case "previewStart":
        if(db.voice.name===studio||!db.voice.name)playClip("ten",db.voice.rate,toast);
        else speak(voiceList().find(x=>x.voiceURI===db.voice.name),db.voice.rate,script.ten);
        break;
      case "testRest": {
        const ids=["rest75","ten","go","next_squat"];
        if(val("chosen")===studio)playClip(ids,number("rate"),toast);
        else speak(voices[number("chosen")], number("rate"),ids.map(x=>script[x]).join(" "));
        break;
      }
      case "testVoice":
        if (val("chosen") === studio)
          playClip(previewCue, number("rate"), toast);
        else
          speak(voices[number("chosen")], number("rate"), script[previewCue]);
        break;
      case "lang":
        localStorage.setItem(langKey, english ? "th" : "en");
        location.assign(pageOf(english ? "th" : "en"));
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
          awake: $("#optAwake").checked,
          repTone:db.voice.repTone!==false,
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
      case "image":pictureLab(arg);break;
      case "tryPhoto":void matchFile(arg);break;
      case "showRef":showRef(arg);break;
      case "amount":$("#portions").value=n;displayEstimate();break;
      case "portion":portion(n);break;
      case "foodTab":
        if (n && needPro("food")) break;
        foodTab = n;
        render();
        break;
      case "menu":
        if (n !== (new Date().getDay() + 6) % 7 && needPro("food")) break;
        mealDay = n;
        foodTab = 0;
        render();
        break;
      case "bulk":settingsBulk();break;
      case "weigh":weighIn();break;
      case "useObserved":{
        const value=review(db).proposal;if(value)$("#planBase").value=value;
        displayBulk();break;}
      case "labelMeal":
        modal("มื้อเพิ่มเติม",`<form id="labelForm"><p>กรอกยอดตามปริมาณที่กินจริง หลีกเลี่ยงการนับซ้ำกับเมนูที่บันทึกไปแล้ว</p>
        ${input("labelKcal","พลังงาน (kcal)","",1,5000,1,true)}
        ${input("labelProtein","โปรตีน (กรัม)","",0,400,.1,true)}
        <button class="primary wide">บันทึกวันนี้</button></form>`);break;
      case "completeDay":{
        const done=db.completeDays?.includes(dayKey());
        reopenDay();
        if(!done&&db.meals.some(x=>x.date===dayKey()))db.completeDays.push(dayKey());
        await persist();render();break;
      }
      case "boostHalf":
      case "boost":
        reopenDay();
        db.meals.push({date:dayKey(),boost:n,portions:action==="boostHalf"?.5:1});
        await persist();render();toast("บันทึกชุดเสริมวันนี้แล้ว");break;
      case "eat":
        reopenDay();
        db.meals.push({ date: dayKey(), id: n });
        await persist();
        render();
        toast(`บันทึก ${food[n][0]} แล้ว`);
        break;
      case "uneat":reopenDay();
        db.meals.splice(n, 1);
        await persist();
        render();
        break;
      case "checkin":
        checkin();
        break;
      case "cardio":
        if (!agreed()) modal("ก่อนเริ่มฝึก", `${doctorNote()}<p>${stopInfo}</p>${btn("beginCardio:" + arg, "อ่านแล้ว รับทราบ · เริ่มจับเวลา", "primary wide")}`);
        else await beginCardio(arg);
        break;
      case "beginCardio":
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
      case "updateLater":
        updateReady = false;
        showUpdate();
        break;
      case "update":
        navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
        (await navigator.serviceWorker.getRegistration())?.waiting?.postMessage("update");
        break;
      case "healthSpan":
        healthSpan = n;
        $("#health").innerHTML = healthPanel();
        $(`[data-do="healthSpan:${n}"]`).focus({ preventScroll: true });
        break;
      case "saveHealth": {
        if (!previewHealth) break;
        const { format, pulse, ...next } = previewHealth;
        const known = new Set(db.pulse.map((x) => x.at)),
          added = pulse.filter((x) => !known.has(x.at));
        if (known.size + added.length > 100000) {
          toast("ชีพจรเกิน 100,000 ค่า ไม่มีการแก้ไขข้อมูล");
          break;
        }
        db.health = mergeHealth(db.health, next);
        db.pulse = [...db.pulse, ...added.map((x) => ({ ...x, source: "imported" }))].sort((x, y) => x.at - y.at);
        previewHealth = null;
        const saved = await persist();
        close();
        nav(4);
        if (saved !== false) toast("นำเข้าในเครื่องแล้ว ลบไฟล์ที่ส่งมาได้เลย");
        break;
      }
      case "dropHealth":
        delete db.health;
        await persist();
        close();
        render();
        toast("ลบข้อมูลสุขภาพแล้ว ชีพจรในประวัติฝึกยังอยู่");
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
// Quiet during training: the pill waits until nothing is running.
let updateReady = false;
function showUpdate() {
  $("#update").hidden = !updateReady || !!(db?.active || db?.timer);
}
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
  // After the pictures on screen, so the worker finds them in the browser cache instead of fetching them again.
  galleryReady
    .then(() => navigator.serviceWorker.register("./sw.js", { scope: "./app" }))
    .then((r) => {
      const offer = () => {
        if (r.waiting && navigator.serviceWorker.controller) {
          updateReady = true;
          showUpdate();
        }
      };
      offer();
      r.addEventListener("updatefound", () => r.installing?.addEventListener("statechange", offer));
    })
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
  syncLock();
  if (document.hidden) {stopCamera();releaseTone();stopVoice()}
  else tick();
});
window.addEventListener("pagehide", () => { stopCamera();releaseTone(); keepAwake(false); });
window.addEventListener("pageshow", syncLock);
window.addEventListener("pagehide", stopVoice);
setInterval(tick, 300);
function startAccount() {
  void account.start({
    db: () => db,
    keep: () => save(db).catch((e) => {
      warning();
      throw e;
    }),
    changed() {
      const line = $("#syncState");
      if (!line) return;
      if (line.dataset.pro !== String(account.isPro())) accountPage(); // Pro began or ended while this was open.
      else line.textContent = syncWords();
    },
    // New rows from another device wait for the next page while a workout, a timer or a dialog is open.
    render: () => !db.active && !db.timer && !dialog.open && !newcomer && render(),
    signedIn() {
      if (newcomer) {
        newcomer = false;
        greet();
        render();
      }
      accountPage();
    },
    signInFailed: () => toast("เข้าบัญชีไม่สำเร็จ ลิงก์อาจหมดอายุหรือเปิดคนละเบราว์เซอร์ ขอใหม่แล้วใช้รหัสจากอีเมลได้"),
  });
  if (location.hash === "#pro" && selling && !newcomer) account.isPro() ? accountPage() : upgrade();
}
async function init() {
  try {
    localStorage.setItem("athlete-lab-home", "1"); // landing.js: this browser knows the app has its own address.
    const data = await open(),
      chosen = localStorage.getItem(langKey);
    // English is the front page. People who chose Thai, or have a log from before there was a choice, keep Thai.
    if (english && (chosen === "th" || (!chosen && data))) {
      localStorage.setItem(langKey, "th");
      location.replace(pageOf("th"));
      return;
    }
    localStorage.setItem(langKey, english ? "en" : "th");
    if (data?.sealed) {
      lockedData = data;
      unlockView();
      return;
    }
    db = data ? await unpack(data) : fresh();
    newcomer = !data && !greeted();
    if (!data && english && /^en(-US)?$/i.test(navigator.language)) db.profile.unit = "lb";
    if (!db.voice.muted && db.voice.name !== studio) voiceList();
    if (!db.voice.muted) void loadCoach();
    today();
    render();
    startAccount();
  } catch {
    main.innerHTML =
      "<h1>เปิดข้อมูลไม่ได้</h1><p>ตรวจว่าเบราว์เซอร์อนุญาตให้บันทึกข้อมูล แล้วเปิดใหม่ ข้อมูลเดิมยังไม่ถูกลบ</p>";
  }
}
init();
