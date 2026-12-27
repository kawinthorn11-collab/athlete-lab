import {offset,dayKey} from "./store.js";
import {consumedToday} from "./food.js";
const mean=xs=>xs.reduce((v,x)=>v+x,0)/xs.length;
export const isAdult=p=>p.age==null?!!p.adult:p.age>=18;
export const showBulk=p=>p.bulk!==false&&(p.age==null||p.age>=18);
export function target(p){
 if(!isAdult(p)||!showBulk(p)||!p.planBase)return null;
 const added=Math.round(p.planBase*(p.surplus??10)/100)
 return {base:p.planBase,added,kcal:p.planBase+added}
}
export function bodyWeights(db,today=dayKey()) {
 // A separate weigh-in can be recorded before exercise, without guessing effort.
 const byDate = new Map()
 for(const item of [...db.checks,...(db.weights||[])])if(item.kg&&offset(item.date,today)>=0)byDate.set(item.date,item.kg);
 return [...byDate].sort(([a],[b])=>a.localeCompare(b))
}
export function review(db,today=dayKey()){
 const weights=bodyWeights(db,today), weeks=[[],[]];
 for(const [day,kg] of weights){
  const n=offset(day,today);
  if(n>=0&&n<14)weeks[Math.floor(n/7)].push(kg);
 }
 const current=weeks[0].length>=4?mean(weeks[0]):null;
 const prior=weeks[1].length>=4?mean(weeks[1]):null;
 const percent=prior&&current?(current/prior-1)*100:null;
 const complete=new Set((db.completeDays||[]).filter(day=>offset(day,today)>=0&&offset(day,today)<14));
 const days=new Map();
 for(const meal of db.meals){
   if(!complete.has(meal.date))continue;
   if(!days.has(meal.date))days.set(meal.date,[]);
   days.get(meal.date).push(meal);
 }
 const intake=[...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,m])=>({date,...consumedToday(m)}));
 let avg,proposal;
 if(intake.length){
   avg={low:Math.round(mean(intake.map(d=>d.low))),high:Math.round(mean(intake.map(d=>d.high)))}
   const midpoint=Math.round((avg.low+avg.high)/2);
   // A conservative, optional starting point, never automatically adopted.
   if(isAdult(db.profile)&&intake.length===14&&percent!=null&&Math.abs(percent)<.25&&midpoint>=1000&&midpoint<=8000)proposal=midpoint;
 }
 return {weights,prior,current,percent,intake,avg,proposal,n:weeks.map(x=>x.length)}
}
export function nextReview(r){
 if(r.percent==null)return "ชั่งในเวลาใกล้กันอย่างน้อย 4 วันในแต่ละสัปดาห์เพื่อเทียบแนวโน้ม จดอาหารให้ครบทุกมื้อรวมเครื่องดื่ม";
 if(r.percent<.25)return "ถ้าตั้งใจเพิ่มมวลและน้ำหนักยังไม่ขยับต่อเนื่อง ให้เช็กความครบถ้วนของมื้อและปริมาณจริงก่อนลองเพิ่มส่วนเล็ก ๆ ประเมินอีกครั้งใน 2 สัปดาห์";
 if(r.percent<=.5)return "น้ำหนักเฉลี่ยเพิ่มอย่างค่อยเป็นค่อยไป คงส่วนที่กินแล้วฝึกไหว ติดตามแรงยกและการฟื้นตัวต่อ";
 return "น้ำหนักขึ้นค่อนข้างเร็ว ยังไม่ต้องเร่งเพิ่มอาหาร ตรวจเวลาชั่ง น้ำและความเค็ม แล้วดูต่ออีกสัปดาห์";
}
