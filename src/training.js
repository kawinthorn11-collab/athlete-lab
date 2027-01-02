import { extra } from "./extra-moves.js";
import { more, moreAlternatives, moreBoth } from "./more-moves.js";
export const phases = [
  ["Foundation", "สร้างพื้นฐาน", "เริ่มเบา เน้นแนวข้อและหายใจสม่ำเสมอ"],
  ["Build", "เพิ่มแรง", "เมื่อทำครบโดยไม่เสียฟอร์มและฟื้นตัวดี ค่อยเพิ่มครั้งก่อนเพิ่มน้ำหนักทีละน้อย"],
  ["Performance", "ต่อยอด", "รักษาแรงและคุณภาพท่า"],
];
// The chosen cardio: its day in the calendar, its name, and what to do in each phase.
export const sports = {
  walk: ["W", "เดินออกกำลัง", ["เดินสบาย 10–15 นาที", "เดิน 15–20 นาที", "เดิน 16–24 นาที ในระดับที่ยังพูดเป็นประโยคได้"]],
  run: ["N", "วิ่ง", ["วิ่งเหยาะ 1 นาที สลับเดิน 2 นาที รวม 10–15 นาที", "วิ่งเหยาะ 2 นาที สลับเดิน 2 นาที รวม 15–20 นาที", "วิ่งเหยาะ 4 นาที สลับเดิน 1 นาที รวม 16–24 นาที"]],
  ball: ["C", "บาส", ["เลี้ยงบอลอยู่กับที่สลับเดินสบาย รวม 10–15 นาที", "เลี้ยงบอลช้า ๆ 1 นาที สลับเดิน 2 นาที รวม 15–20 นาที", "เลี้ยงบอลเปลี่ยนทิศช้า ๆ หรือชู้ต 2 นาที สลับเดิน 2 นาที รวม 16–24 นาที ไม่มีการสปรินต์เต็มแรง"]],
  cycle: ["Y", "ปั่นจักรยาน", ["ปั่นเบา 10–15 นาที ตั้งเบาะให้เข่ายังงอเล็กน้อยตอนเหยียดขา", "ปั่น 15–20 นาที เพิ่มแรงต้านทีละน้อย", "ปั่น 16–24 นาที ในระดับที่ยังพูดเป็นประโยคได้"]],
  mobility: ["M", "เคลื่อนไหวเบา ๆ", ["ขยับข้อเท้า สะโพก หลังบน และไหล่ช้า ๆ รวม 10–15 นาที", "ทำวนท่าเคลื่อนไหวช้า ๆ รวม 15–20 นาที", "ทำวนท่าเคลื่อนไหวเต็มช่วงที่สบาย รวม 16–24 นาที"]],
};
// Plans made before this choice existed have none. Those without a goal, or with the old basketball goal, keep their court day.
export const sportOf = (p) => p.cardio || (!p.goal || p.goal === "ball" ? "ball" : "walk");
export const sportPlan = Object.fromEntries(Object.values(sports).map(([kind, , plan]) => [kind, plan]));
export const days = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"];
export const titles = {
  Q:"Single drill",
  A: "Full Body A",
  B: "Full Body B",
  U: "Upper Body",
  L: "Lower Body",
  W: "Easy Walk",
  C: "Basketball",
  N: "Easy Run",
  Y: "Easy Ride",
  M: "Mobility Flow",
  R: "Rest Day",
};
export const series = {
  A: ["squat", "floor", "row", "bridge", "curl"],
  B: ["hinge", "wall", "pullover", "split", "raise"],
  U: ["floor", "row", "press", "pullover", "curl"],
  L: ["squat", "hinge", "split", "bridge", "raise"],
};
export function stage(w) {
  return Math.floor((w - 1) / 4);
}
export const goals = {
  muscle: ["เพิ่มกล้าม (Bulk)", "ฝึกเวท พร้อมพลังงานส่วนเพิ่ม", "press"],
  lean: ["ลดไขมัน (Cut)", "ฝึกเวท ขยับบ่อยขึ้น กินน้อยลงเล็กน้อย", "walk"],
  maintain: ["คงน้ำหนัก / Recomp", "ฝึกเวท กินเท่าที่ใช้", "squat"],
  // Chosen before the three above replaced them.
  strong: ["แข็งแรงขึ้น"],
  ball: ["เล่นบาสดีขึ้น"],
};
export const goalChoices = ["muscle", "lean", "maintain"];
// Four days means upper and lower from the first week. The older switch began in week 5.
export const fourDays = (w, { days, split }) => (days ? days === 4 : !!split && w > 4);
export function week(w, p) {
  const { first = 0 } = p;
  // A plan that began on another day than Monday runs its seven days from there.
  if (first) return [...(w > 1 ? week(w - 1, { ...p, first: 0 }).slice(-first) : Array(first).fill("R")), ...week(w, { ...p, first: 0 }).slice(0, 7 - first)];
  const mix = w % 2 ? ["A", "B"] : ["B", "A"],
    sport = sports[sportOf(p)][0],
    // Court and running days turn into a walk in the lighter weeks. Basketball stays on the weekend.
    last = w % 4 === 0 && (sport === "C" || sport === "N") ? "W" : sport,
    mid = sport === "C" ? "W" : last;
  if (fourDays(w, p)) return ["U", "L", mid, "U", "L", last, "R"];
  return [mix[0], mid, mix[1], p.goal === "lean" ? "W" : "R", mix[0], last, "R"];
}
export function dose(w, easy, starter) {
  const deload = w % 4 === 0;
  return {
    sets: easy ? 1 : (deload ? 2 : 3) - (starter ? 1 : 0),
    reps: easy ? "6–8" : w < 3 ? "8–10" : "8–12",
    rir: easy || deload || w <= 4 ? 3 : 2,
    rest: w <= 4 ? 75 : 90,
  };
}
export const exercises = {
  squat: [
    "Goblet Squat",
    "หน้าขา · ก้น",
    "ดัมบ์เบล",
    "ถือชิดอก เท้ากว้างราวไหล่ ลดสะโพกเท่าที่ส้นไม่ลอย ดันพื้นลุกขึ้น",
    "เข่าหุบเข้า ส้นลอย หรือหลังงอ",
    "ย่อลง",
    "ยืนขึ้น",
    "Keep the weight close to your chest. Knees follow your toes. Inhale down. Exhale as you stand.",
    "air",
  ],
  floor: [
    "DB Floor Press",
    "อก · หลังแขน",
    "ดัมบ์เบล",
    "นอนหงายชันเข่า จับดัมบ์เบลเบาสองข้าง ข้อมืออยู่เหนือศอก ลดแขนทำมุมราว 45° กับลำตัวจนต้นแขนแตะพื้นเบา ๆ แล้วดันขึ้นเหนืออก",
    "กระแทกศอกกับพื้น หรือปล่อยข้อมือพับ",
    "ลดแขน",
    "ดันขึ้น",
    "Keep wrists above elbows. Lower gently as you breathe in. Breathe out as you press.",
    "wall",
  ],
  row: [
    "One-arm Row",
    "หลัง · หน้าแขน",
    "ม้านั่ง + ดัมบ์เบล",
    "วางมือหนึ่งบนม้านั่งที่มั่นคง พับสะโพก หลังเป็นกลาง ดึงศอกอีกข้างไปทางสะโพก ทำทั้งสองข้าง",
    "บิดไหล่เพื่อเหวี่ยงน้ำหนัก หรือยักไหล่",
    "ลดน้ำหนัก",
    "ดึงศอก",
    "Brace with one hand. Inhale as you lower. Exhale and draw the elbow toward your hip. Switch sides.",
    "w",
  ],
  bridge: [
    "Glute Bridge",
    "ก้น · หลังขา",
    "น้ำหนักตัว",
    "นอนชันเข่า วางเท้าเต็มพื้น เก็บซี่โครง ดันส้นเท้ายกสะโพกจนไหล่ สะโพก เข่าเรียงกัน",
    "แอ่นเอวเพื่อยกสูง หรือกดคอ",
    "ลดสะโพก",
    "ยกสะโพก",
    "Keep ribs down. Breathe out and lift the hips. Breathe in as you lower.",
    "hinge",
  ],
  curl: [
    "Hammer Curl",
    "หน้าแขน · ปลายแขน",
    "ดัมบ์เบล",
    "ยืนแขนข้างตัว หันฝ่ามือเข้าหากัน งอศอกยกขึ้นอย่างช้า ๆ รักษาต้นแขนให้นิ่ง",
    "โยกหลังหรือดันศอกไปข้างหน้า",
    "เหยียดแขนลง",
    "งอศอก",
    "Keep elbows by your sides. Exhale as you curl and inhale as you lower.",
    "row",
  ],
  hinge: [
    "DB Romanian Deadlift",
    "หลังขา · ก้น",
    "ดัมบ์เบล",
    "เข่างอเล็กน้อย ดันสะโพกไปหลัง ไล่น้ำหนักชิดขา หยุดเมื่อตึงหลังขาและหลังยังเป็นกลาง แล้วเหยียดสะโพก",
    "ก้มหลังไล่ความลึก หรือเอนหลังตอนจบ",
    "พับสะโพก",
    "เหยียดตัว",
    "Hips back. Keep the weights close. Inhale as you hinge. Exhale and stand tall.",
    "bridge",
  ],
  wall: [
    "Wall Push-up",
    "อก · หลังแขน",
    "ผนังมั่นคง",
    "วางมือระดับอกบนผนัง ถอยเท้าเล็กน้อย เกร็งลำตัวเป็นเส้นตรง งอศอกเฉียงลงเล็กน้อย แล้วดันออก",
    "ปล่อยเอวตกหรือกางศอกจนไหล่ตึง",
    "เข้าใกล้ผนัง",
    "ดันออก",
    "Stay tall from head to heel. Inhale toward the wall. Exhale as you push away.",
    "floor",
  ],
  pullover: [
    "DB Pullover",
    "ปีกหลัง · อก",
    "ดัมบ์เบล",
    "นอนชันเข่า ใช้สองมือจับดัมบ์เบลชิ้นเดียวที่ล็อกแน่นและเบาเหนืออก งอศอกนิดเดียว ลดไปทางเหนือศีรษะในระยะสบาย แล้วดึงกลับ",
    "ฝืนช่วงไหล่หรือแอ่นเอว หยุดถ้าเจ็บ",
    "ลดไปด้านหลัง",
    "ดึงกลับเหนืออก",
    "Use a light weight. Keep ribs down. Inhale as you reach back. Exhale to return over the chest.",
    "w",
  ],
  split: [
    "Split Squat",
    "หน้าขา · ก้น",
    "น้ำหนักตัว",
    "แยกเท้าหน้าหลังเหมือนยืนบนรางคู่ แตะผนังช่วยทรงตัว ย่อเข่าหลังลง ดันเท้าหน้าขึ้น ทำทั้งสองข้าง",
    "เท้าอยู่เส้นเดียวจนเซ หรือเข่าหน้าพับเข้า",
    "ย่อลง",
    "ดันขึ้น",
    "Use support. Inhale straight down. Exhale through the front foot to stand. Repeat on both sides.",
    "air",
  ],
  raise: [
    "Calf Raise",
    "น่อง",
    "น้ำหนักตัว",
    "ยืนบนพื้นเรียบ แตะผนังช่วยทรงตัว ค่อย ๆ ยกส้นทั้งสองแล้ววางกลับ",
    "เด้งตัวหรือพลิกข้อเท้าออก",
    "ลดส้น",
    "เขย่ง",
    "Use support. Exhale and lift both heels. Inhale and lower slowly.",
    "seated",
  ],
  press: [
    "DB Shoulder Press",
    "ไหล่ · หลังแขน",
    "ดัมบ์เบล",
    "ยืนเท้ากว้างสะโพก ถือดัมบ์เบลเบาระดับไหล่ หันฝ่ามือเข้าหากัน ดันขึ้นในช่วงที่สบาย",
    "แอ่นเอวหรือยักไหล่จนคอตึง",
    "ลดมาระดับไหล่",
    "ดันขึ้น",
    "Keep your ribs down. Exhale as you press overhead. Inhale as you lower to your shoulders.",
    "wall",
  ],
  air: [
    "Bodyweight Squat",
    "หน้าขา · ก้น",
    "น้ำหนักตัว",
    "ยืนเท้ากว้างราวไหล่ เหยียดแขนไปหน้า ย่อสะโพกตามระยะที่คุมได้ แล้วกดเต็มเท้ายืน",
    "เข่าหุบหรือยกส้น",
    "ย่อ",
    "ลุก",
    "Keep your heels down. Breathe in as you sit back. Breathe out as you stand.",
    "squat",
  ],
  w: [
    "Prone W Raise",
    "หลังส่วนบน · ไหล่หลัง",
    "น้ำหนักตัว",
    "นอนคว่ำ หน้าผากบนผ้าพับ งอแขนเป็นรูป W ดึงสะบักเบา ๆ ยกมือและศอกจากพื้นเล็กน้อย",
    "เงยคอหรือแอ่นเอว",
    "วางแขน",
    "ยกแขน",
    "Keep the neck neutral. Exhale and gently squeeze the shoulder blades. Inhale and relax.",
    "row",
  ],
  seated: [
    "Seated Calf Raise",
    "น่อง",
    "ม้านั่ง",
    "นั่งหลังตรง เท้าวางราบ เข่าประมาณมุมฉาก ยกส้นค้างสั้น ๆ แล้ววางช้า ๆ",
    "ใช้แรงโยกตัวหรือพลิกข้อเท้า",
    "วางส้น",
    "ยกส้น",
    "Sit tall. Exhale and raise your heels. Inhale on the way down.",
    "raise",
  ],
};
export const both = (id) => ["row", "split", "thigh", "squeeze", "lunge","lateral","deadbug","bird","march","step","ankle",...moreBoth].includes(id);
export const gym = `<details><summary>ก่อนไปฟิตเนส</summary>
<p>เช็กเวลาเปิดและวันหยุดของฟิตเนสก่อนเดินทาง แอปไม่มีข้อมูลส่วนนี้</p>
<b>อุปกรณ์ที่แผนนี้ใช้ได้</b><p>ดัมบ์เบล ม้านั่งปรับระดับ บาร์เบล บาร์โหน และลู่วิ่งหรือพื้นที่เดิน ตรวจสภาพทุกชิ้นก่อนใช้</p>
<b>ถ้าอุปกรณ์ไม่ครบ</b><p>เลือก Row แทนเครื่องดึง หรือเดินบนพื้นแทนลู่</p>
<p>ถ้าไม่เคยใช้อุปกรณ์ชิ้นไหน ขอให้เจ้าหน้าที่สอนก่อน</p></details>`;
export const stopInfo =
  "หยุดทันทีถ้าเจ็บ เวียนหัว เจ็บหน้าอก หรือหอบผิดปกติ ขอความช่วยเหลือฉุกเฉินเมื่อเจ็บหน้าอก หายใจลำบากมาก หรือใกล้หมดสติ";

Object.assign(exercises, {
  kneePush: [
    "Knee Push-up",
    "อก · หลังแขน",
    "น้ำหนักตัว",
    "วางมือกว้างกว่าไหล่นิดเดียว เข่าบนพื้นที่นุ่มพอ ลำตัวตรงจากเข่าถึงไหล่ งอศอกเฉียงหลัง ลดอกเท่าที่ทำได้แล้วดันขึ้น",
    "ปล่อยสะโพกตกหรือกางศอกออกด้านข้างมากเกิน",
    "ลดอก",
    "ดันพื้น",
    "Keep hips in line with shoulders and knees. Breathe in as you lower. Breathe out as you press away.",
    "wall",
  ],
  squeeze: [
    "Self-resisted Curl",
    "หน้าแขน",
    "น้ำหนักตัว",
    "เก็บศอกใกล้ลำตัว หงายฝ่ามือ วางมืออีกข้างบนปลายแขนเพื่อออกแรงต้านเบา ๆ งอและลดศอกช้า ๆ แล้วสลับข้าง",
    "กดแรงจนขยับไม่ได้หรือพับข้อมือ",
    "ลดแขน",
    "งอศอก",
    "Gently resist with your other hand. Exhale as you curl. Inhale as you lower. Switch arms.",
    "w",
  ],
  thigh: [
    "Supported DB Row",
    "หลัง · หน้าแขน",
    "ดัมบ์เบล",
    "ยืนแยกเท้าหน้าหลัง พับสะโพก วางมือว่างบนต้นขาหน้าเหนือเข่าเพื่อพยุงตัว ดึงศอกเข้าหาสะโพก ทำทั้งสองข้าง",
    "วางมือกดลูกสะบ้า บิดลำตัว หรือยักไหล่",
    "ผ่อนแขนลง",
    "ดึงขึ้น",
    "Brace on your thigh above the knee. Inhale down and exhale as you row. Repeat both sides.",
    "w",
  ],
  assisted: [
    "Foot-assisted Pull-up",
    "ปีกหลัง · หน้าแขน",
    "บาร์โหน",
    "ใช้เฉพาะบาร์ที่ยึดแน่นและจับได้โดยเท้ายังแตะพื้น งอเข่าเล็กน้อย จับกว้างราวไหล่ ใช้ขาช่วยดึงอกขึ้นใกล้บาร์ ค่อย ๆ ลดตัว เท้าแตะพื้นตลอด หากบาร์สูงเกินให้เปลี่ยนเป็น Row",
    "กระโดดเกาะ เหวี่ยงขา ชะโงกคอ หรือใช้เก้าอี้ไม่มั่นคง",
    "ลดตัว",
    "ดึงขึ้น",
    "Use a secure bar. Keep your feet supported on the floor. Exhale as you pull. Inhale on the way down. No swinging.",
    "thigh",
  ],
  barcurl: [
    "Barbell Curl",
    "หน้าแขน · ปลายแขน",
    "บาร์เบล",
    "ใช้บาร์เบาที่คุมได้ทั้งชุด ล็อกแผ่นให้แน่น ยืนจับหงายมือกว้างราวไหล่ งอศอกยกบาร์ขึ้น ลดลงช้า ๆ ถ้าบาร์เปล่ายังหนักให้ใช้ดัมบ์เบลแทน",
    "โยกลำตัวเพื่อยกบาร์ หรือหักข้อมือ",
    "ลดบาร์",
    "งอศอก",
    "Use a light bar. Wrists straight. Exhale as you curl. Inhale as you lower under control.",
    "curl",
  ],
  freehinge: [
    "Hip Hinge",
    "ก้น · หลังขา",
    "น้ำหนักตัว",
    "ยืนเข่าอ่อน วางมือที่สะโพก ดันสะโพกไปด้านหลัง คงหลังเป็นกลาง แล้วยืนขึ้น",
    "ก้มคอลงหรือแอ่นหลังตอนยืน",
    "พับสะโพก",
    "เหยียดตัว",
    "Keep your spine neutral. Inhale and push your hips back. Exhale as you stand.",
    "bridge",
  ],
  reverse: [
    "Reverse Snow Angel",
    "หลังส่วนบน · ไหล่หลัง",
    "น้ำหนักตัว",
    "นอนคว่ำบนพื้นเรียบ หน้าผากวางบนผ้าพับ เหยียดแขนข้างลำตัว ยกมือจากพื้นน้อย ๆ แล้วกวาดออกถึงแนวไหล่ช้า ๆ และกลับ",
    "เกร็งคอ ยกไหล่ หรือฝืนจนเจ็บ",
    "กวาดแขนกลับ",
    "กวาดแขนออก",
    "Keep the neck relaxed. Exhale as you sweep your arms out. Inhale on the way back.",
    "w",
  ],
});
Object.assign(exercises,extra,more);
export const equipment = { db: "ดัมบ์เบล", bar: "บาร์เบล", pull: "บาร์โหน" };
export const locations = { gym: "ฟิตเนส", home: "บ้าน" };
export function sessionList(kind, place, gear) {
  if (!series[kind]) return null;
  if (place === "gym") return [...series[kind]];
  const dumb = gear.includes("db"),
    bar = gear.includes("bar"),
    pull = gear.includes("pull");
  const legs = dumb ? "squat" : "air",
    press = dumb ? "floor" : "wall",
    row = dumb ? "thigh" : "w",
    hip = dumb ? "hinge" : "freehinge";
  const arms = bar ? "barcurl" : dumb ? "curl" : "squeeze";
  const vertical = pull ? "assisted" : dumb ? "pullover" : "reverse";
  return {
    A: [legs, press, pull ? "assisted" : row, "bridge", arms],
    B: [hip, "wall", row, "split", "raise"],
    U: [press, row, dumb ? "press" : "kneePush", vertical, arms],
    L: [legs, hip, "split", "bridge", "raise"],
  }[kind];
}
export function alternatives(id, place, gear) {
  const candidates = {
    ...moreAlternatives,
    lunge:["split","air","lateral"],sumo:["air","squat"],lateral:["sumo","lunge","step"],
    deadbug:["bird","bridge"],bird:["deadbug","cat"],cat:["bird","freehinge"],
    sideRaise:["w","press"],barRow:["thigh","w","assisted"],pushup:["kneePush","wall","floor"],
    curlUp:["curl","squeeze","barcurl"],march:["ankle","step"],step:["march","lateral"],
    barRdl:["freehinge","hinge","bridge"], rear:["reverse","w","barRow"],ankle:["march","seated"],
    squat: ["air", "split","sumo","lunge"],
    air: ["squat", "split","sumo","lateral"],
    floor: ["wall","kneePush","pushup"],
    wall: ["floor", "kneePush","pushup"],
    row: ["w", "thigh","barRow","rear"],
    thigh: ["w", "assisted","barRow","rear"],
    bridge: ["freehinge", "hinge","deadbug","bird"],
    curl: ["barcurl", "squeeze","curlUp"],
    hinge: ["freehinge", "bridge","barRdl","bird"],
    pullover: ["w", "thigh","assisted","barRow"],
    split: ["air", "bridge","lunge","lateral"],
    raise: ["seated", "split","ankle","march"],
    press: ["wall","sideRaise","pushup"],
    w: ["thigh", "reverse","rear","barRow"],
    seated: ["raise"],
    assisted: ["thigh", "w","barRow"],
    barcurl: ["curl", "squeeze","curlUp"],
    freehinge: ["bridge","barRdl","cat"],
    reverse: ["w"],
    kneePush: ["wall","pushup"],
    squeeze: ["curl", "w"],
  };
  return candidates[id].filter(k=>available(k,place,gear));
}
export function available(k,place,gear){
 const equip=exercises[k][2];
 if(place==="gym")return true;
 return !equip.includes("ม้านั่ง") && Object.entries(equipment).every(([id,name])=>!equip.includes(name)||gear.includes(id))
}

export const gearOf = (id) => (exercises[id][2].includes("บาร์เบล") ? "bar" : exercises[id][2].includes("ดัมบ์เบล") ? "db" : "body");
// The closest moves first, then others for the same main muscle, then those that share any muscle with it.
export function swaps(id, place, gear) {
  const muscles = (k) => exercises[k][1].split(" · "),
    own = muscles(id),
    others = Object.keys(exercises).filter((k) => k !== id && available(k, place, gear));
  return [...new Set([...alternatives(id, place, gear), ...others.filter((k) => muscles(k)[0] === own[0]), ...others.filter((k) => muscles(k).some((m) => own.includes(m)))])];
}
