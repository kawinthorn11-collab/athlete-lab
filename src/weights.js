import {exercises,dose} from './training.js'
export const roundKg=(n)=>Math.round(100*n)/100;
// Every stored weight is in kilograms. Pounds exist only on screen and in the fields.
let pounds=false;
export const useUnit=(unit)=>{pounds=unit==="lb"};
export const unitName=()=>pounds?"ปอนด์":"กก.";
export const toKg=(n)=>pounds&&n!=null?n*.45359237:n;
export const shown=(kg)=>kg==null?kg:roundKg(pounds?kg/.45359237:kg);
export const load=(kg)=>shown(kg)+" "+unitName();
export function loadType(id) {
 const equip=exercises[id]?.[2]||"";
 if(equip.includes("บาร์เบล"))return "bar";
 if(!equip.includes("ดัมบ์เบล"))return "body";
 if(["squat","pullover","triExt","sumoDb"].includes(id))return "single";
 return ["row","thigh","conc","sideBend"].includes(id)?"side":"pair";
}
export const loadLabel={
 body:"ใช้น้ำหนักตัว · ลงบันทึกน้ำหนักภายนอก 0",
 bar:"กรอกน้ำหนักรวมบาร์และแผ่นทั้งสองข้าง",
 single:"ดัมบ์เบล 1 ลูก จับสองมือ · กรอกน้ำหนักลูกเดียว",
 side:"ดัมบ์เบล 1 ลูก · กรอกน้ำหนักที่ใช้ต่อข้าง",
 pair:"ดัมบ์เบล 2 ลูก · กรอกน้ำหนักต่อลูก"
}
export function weightNote(id,kg,bar){
 const type=loadType(id);
 if(type==="body")return kg===0?"น้ำหนักตัว":"ท่านี้ใช้น้ำหนักตัว กรอก 0";
 if(!Number.isFinite(kg)||kg<0||kg>500)return "";
 if(type==="bar"){
  if(!bar)return "รวม "+load(kg)+" · ระบุน้ำหนักบาร์เปล่าเพื่อคำนวณแผ่น";
  if(kg<bar)return "ยอดรวมต่ำกว่าบาร์เปล่า ตรวจน้ำหนักหรือเปลี่ยนท่า";
  return "บาร์ "+shown(bar)+" + แผ่นข้างละ "+Number(((shown(kg)-shown(bar))/2).toFixed(3))+" × 2 = "+load(kg);
 }
 if(type==="pair")return load(kg)+"/มือ × 2 = รวม "+load(kg*2);
 return load(kg)+" × 1 ลูก"+(type==="side"?" · ทำซ้ายและขวา":"");
}
export function loadAdvice(id,log,week,easy,delta,starter){
 const type=loadType(id), plan=dose(week,easy,starter);
 const history=log.filter(s=>s.sets.some(v=>v.id===id)).slice(-2);
 const previous=history.at(-1)?.sets.filter(v=>v.id===id).at(-1);
 const kg=previous?.kg
 const hold=(text)=>({text,previous});
 if(type==="body")return hold("ไม่ต้องเพิ่มน้ำหนัก คุมจังหวะทั้งสองทาง พักเมื่อคุมแนวไม่ได้");
 if(!kg)return hold((type==="bar"?"เริ่มจากบาร์เปล่าเฉพาะเมื่อคุมได้ ถ้าหนักให้ใช้ทางเลือกที่เบากว่า":"เริ่มด้วยลูกเบาที่สุดที่คุมได้ ซ้อมท่าเปล่าก่อน")+
 " · ตั้งเป้า "+plan.reps+" ครั้ง จบโดยยังทำต่อได้ราว "+plan.rir+" ครั้ง");
 if(easy||week%4===0)return hold("วันนี้เน้นเบา ลดน้ำหนักถ้าจำเป็น ไม่ต้องไล่ตัวเลขครั้งก่อน");
 const [min,max]=plan.reps.split("–").map(Number);
 if(previous.reps<min||(previous.rir!=null&&previous.rir<plan.rir))return hold("ครั้งก่อนต่ำกว่าเป้าหรือเหลือแรงน้อย ลองลดน้ำหนักหนึ่งขั้นถ้ายังล้า และตรวจท่า");
 const twice=history.length===2&&history.every(s=>{
   const sets=s.sets.filter(v=>v.id===id);
   return !s.easy&&s.week%4!==0&&sets.length>=Math.max(plan.sets,dose(s.week,s.easy,s.starter).sets)&&sets.every(v=>Math.abs(v.kg-kg)<.005&&v.reps>=max&&v.rir!=null&&v.rir>=plan.rir+1&&v.checked===true)
 })
 if(!twice)return hold("ถ้าทำได้สบาย ใช้น้ำหนักเดิมแล้วค่อยเพิ่มจำนวนครั้งจนถึง "+max+" ครั้ง รักษาฟอร์มและเหลือแรง "+plan.rir+" ครั้ง");
 if(!delta||delta>kg*.1+1e-6)return hold("ครบเป้าสองครั้งฝึกแล้ว เพิ่มได้เมื่อมีขั้นเล็กพอ ไม่เกิน "+load(kg*.1)+" ถ้ายังไม่มีก็ใช้เดิม");
 const next=toKg(shown(kg+delta))
 if(next>500||next<=kg||next>kg*1.1+.005)return hold("ใช้เดิมก่อน เลือกขั้นน้ำหนักที่เล็กลง");
 return {text:"สองครั้งฝึกล่าสุดคุณทำครบ ไม่ได้แจ้งว่าเจ็บ และมีแรงเหลือ ถ้าไหววันนี้ ลอง "+load(next)+" ("+(type==="bar"?"รวมบาร์":"ต่อลูก")+") ถ้าฟอร์มเปลี่ยนให้ลดลง",previous,next}
}

// Exercise trends keep unilateral repetitions per side. A pair of dumbbells
// is logged per dumbbell. Never compare different moves or invent missing RIR.
export function progressFor(log,id){
 return log.filter(a=>a.sets.some(s=>s.id===id)).sort((a,b)=>a.end-b.end).map(a=>{
   const sets=a.sets.filter(s=>s.id===id);
   const cycles=sets.reduce((n,s)=>n+(s.form?.cycles||0),0);
   const seconds=sets.reduce((n,s)=>n+(s.form?.seconds||0),0);
   return {end:a.end,sets:sets.length,
      reps:sets.reduce((n,s)=>n+s.reps,0),
      peak:Math.max(...sets.map(s=>s.kg)),
      cycles, tempo:cycles?Math.round(seconds/cycles*10)/10:null};
 })
}
