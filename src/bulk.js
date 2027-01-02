import {offset,dayKey} from "./store.js";
import {consumedToday} from "./food.js";
import {sportOf} from "./training.js";
const mean=xs=>xs.reduce((v,x)=>v+x,0)/xs.length;
export const isAdult=p=>p.age==null?!!p.adult:p.age>=18;
export const showBulk=p=>p.bulk!==false&&(p.age==null||p.age>=18);
export const aims=["bulk","cut","keep"];
export const aim=p=>showBulk(p)?"bulk":p.goal==="lean"?"cut":"keep";
export const withAim=(p,a)=>({...p,cardio:sportOf(p),goal:{bulk:"muscle",cut:"lean",keep:"maintain"}[a],bulk:a==="bulk"});
// Mifflin-St Jeor at rest. Without a sex the middle of its two formulas is used.
const resting=p=>p.kg&&p.height&&p.age>=18?10*p.kg+6.25*p.height-5*p.age+({m:5,f:-161}[p.sex]??-78):null;
// What keeps the weight steady: resting energy times an everyday life with three or four sessions a week.
export function estimate(p){
 const rest=resting(p);
 return rest&&Math.round(rest*(p.days===4?1.5:1.45)/10)*10;
}
const light=p=>!!p.height&&!!p.kg&&p.kg/(p.height/100)**2<18.5;
export function target(p){
 if(!isAdult(p))return null;
 const base=p.planBase??estimate(p), way=aim(p);
 // Very heavy bodies do not need protein for every kilogram.
 const body=p.kg&&p.height?Math.min(p.kg,27*(p.height/100)**2):p.kg;
 const protein=body?Math.round(body*{bulk:1.8,cut:2,keep:1.6}[way]):null;
 if(!base)return protein?{protein}:null;
 // A cut never goes below resting energy, and someone already light gets none.
 const added=way==="bulk"?Math.round(base*(p.surplus??10)/100):way==="cut"&&!light(p)?Math.min(0,Math.round(Math.max(base*.85,resting(p)||0,1200))-base):0;
 return {base,added,kcal:base+added,protein,guess:p.planBase==null,light:way==="cut"&&light(p)}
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
export function nextReview(r,way="bulk"){
 if(r.percent==null)return "ชั่งในเวลาใกล้กันอย่างน้อย 4 วันในแต่ละสัปดาห์เพื่อเทียบแนวโน้ม จดอาหารให้ครบทุกมื้อรวมเครื่องดื่ม";
 if(way==="cut"){
  if(r.percent<-1)return "น้ำหนักลงเร็ว ลองเพิ่มอาหารเล็กน้อยเพื่อให้ฝึกไหวและรักษากล้าม แล้วดูต่ออีกสัปดาห์";
  if(r.percent<=-.25)return "น้ำหนักเฉลี่ยลดอย่างค่อยเป็นค่อยไป คงแผนเดิมและกินโปรตีนให้ถึงเป้า";
  return "น้ำหนักยังไม่ลด ตรวจว่าจดครบทุกมื้อรวมเครื่องดื่มก่อน แล้วประเมินอีกครั้งใน 2 สัปดาห์";
 }
 if(way==="keep")return Math.abs(r.percent)<=.5?"น้ำหนักเฉลี่ยคงที่ คงส่วนที่กินอยู่ ดูแรงยกและการฟื้นตัวต่อ":"น้ำหนักเริ่มเปลี่ยน ตรวจเวลาชั่ง น้ำและความเค็ม แล้วดูต่ออีกสัปดาห์ก่อนปรับอาหาร";
 if(r.percent<.25)return "ถ้าตั้งใจเพิ่มมวลและน้ำหนักยังไม่ขยับต่อเนื่อง ให้เช็กความครบถ้วนของมื้อและปริมาณจริงก่อนลองเพิ่มส่วนเล็ก ๆ ประเมินอีกครั้งใน 2 สัปดาห์";
 if(r.percent<=.5)return "น้ำหนักเฉลี่ยเพิ่มอย่างค่อยเป็นค่อยไป คงส่วนที่กินแล้วฝึกไหว ติดตามแรงยกและการฟื้นตัวต่อ";
 return "น้ำหนักขึ้นค่อนข้างเร็ว ยังไม่ต้องเร่งเพิ่มอาหาร ตรวจเวลาชั่ง น้ำและความเค็ม แล้วดูต่ออีกสัปดาห์";
}
