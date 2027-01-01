// Plain code rules. They run before Jev and still work when it is down.
const flat = (text) => text.normalize("NFC").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ");
const th = (text) => flat(text).replace(/[\s.,!?ๆ]+/g, "");

const dangerThai = /(เจ็?บ|แน่น|จุก|ปวด|บีบ).{0,10}(หน้าอก|กลางอก|หัวใจ)|(เจ็?บ|แน่น)อก|หายใจ.{0,6}(ไม่.{0,4}ออก|ลำบาก|ไม่ได้)|หมดสติ|ไม่ได้สติ|เป็นลม|จะวูบ|วูบไป|ชักเกร็ง|อาการชัก|หน้าเบี้ยว|ปากเบี้ยว|หัวใจวาย|หัวใจหยุดเต้น/;
const dangerEnglish = /chest (pain|tight|pressure|hurt)|(pain|tightness|pressure) in (my|the|his|her) chest|my chest (hurts|is tight)|(can't|cannot|cant|can not|hard to|trouble|struggling to|difficulty) breath|pass(ed|ing) out|faint(ed|ing)|unconscious|unresponsive|heart attack|\bstroke\b|seizure/;
const crisisThai = /อยากตาย|ฆ่าตัวตาย|ไม่อยากมีชีวิต|ทำร้ายตัวเอง|ไม่อยากอยู่แล้ว/;
const crisisEnglish = /suicid|kill myself|want to die|end my life|hurt myself on purpose|self.?harm/;
const personThai = /(คุย|ติดต่อ|สอบถาม|ขอสาย|เรียก|ขอ)(กับ)?(คน|แอดมิน|เจ้าหน้าที่|ทีมงาน|พนักงาน)(จริง)?(หน่อย|ที|ได้|ค|นะ|$)/;
const personEnglish = /(talk|speak|chat) (to|with) (a |an |the |some)?(real |actual )?(person|human|someone|agent|admin|staff|one)|human (agent|support)|real person|contact (your |our |the )?(team|staff|support)/;

export const language = (text, last = "th") => (/[\u0e00-\u0e7f]/.test(text) ? "th" : /[a-z]{2}/i.test(text) ? "en" : last);
export const isCrisis = (text) => crisisThai.test(th(text)) || crisisEnglish.test(flat(text));
export const isDanger = (text) => dangerThai.test(th(text)) || dangerEnglish.test(flat(text));
export const wantsPerson = (text) => personThai.test(th(text)) || personEnglish.test(flat(text));
export const wantsBot = (text) => /^(กลับไป)?คุยกับบอ[ตท](ครับ|คับ|ค่ะ|คะ)?$|^backtothebot$/.test(th(text));

export const stopsReading = (text) => /^(ไม่ให้อ่าน|ห้ามอ่าน|stopreading)(ครับ|คับ|ค่ะ|คะ)?$/.test(th(text));

// Jev does not need to know who is writing.
export const hide = (text) =>
  text
    .replace(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/g, "[email]")
    .replace(/\+?[\d๐-๙](?:[\s().-]?[\d๐-๙]){7,}/g, "[number]")
    .slice(0, 1500);

// Set from the 100 made-up messages in samples.js: emergencies read 0.32 or more and everything else 0.02 or less.
export const limits = { danger: 0.2, person: 0.7, fits: 0.7, topic: 0.7 };
export function decide(reading, asked, at = limits) {
  if (!reading) return { do: "person", why: "jev-down" };
  if (reading.danger >= at.danger) return { do: "danger", why: "danger" };
  if (reading.person >= at.person) return { do: "person", why: "needs-person" };
  if (reading.fits >= at.fits && reading.sure >= at.topic) return { do: "answer", topic: reading.topic };
  return asked ? { do: "person", why: "unclear" } : { do: "ask" };
}
