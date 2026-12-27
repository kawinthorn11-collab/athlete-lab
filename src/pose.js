// Heuristic zones for a single camera, not targets for joint range or safety.
// Values are projected angles in the image plane, never anatomical measurements.
const groups = {
  squat: ["squat", "air","sumo"],
  split:["split"],
  floor:["floor"],
  overhead:["pullover"],
  calf:["raise","seated"],
  pull:["assisted"],
  hinge: ["hinge","freehinge","barRdl"],
  curl: ["curl", "barcurl","curlUp"],
  push: ["wall","pushup","kneePush"],
  row: ["row","thigh","barRow"],
  press: ["press"],
  raise: ["sideRaise"],
  bridge: ["bridge"]
};
export const tracks=Object.fromEntries(Object.entries(groups).flatMap(([group,ids])=>ids.map(id=>[id,group])));
export const scanGuide={
  squat:["เข่า","หันหน้าตรงหรือหันข้างก็ได้ ให้เห็นไหล่ถึงสะโพกตลอดตอนย่อ ถ้าหันข้างและเห็นถึงเท้าจะวัดมุมเข่าได้ด้วย","ยืนตามสบาย","ย่อในระยะสบาย","กลับมายืน"],
  split:["เข่าด้านหน้า","หันข้างให้ขาหน้าอยู่ใกล้กล้อง เท้าหน้าแนบพื้น สลับข้างแล้วนับใหม่","ยืนแยกขาหน้าหลัง","ย่อเข่าลง","ดันพื้นขึ้น"],
  floor:["ศอก","นอนหงาย ถ่ายเฉียงจากด้านข้างที่ระดับพื้น เห็นข้อมือ ศอก ไหล่และสะโพก","เริ่มที่ต้นแขนแตะพื้น","ดันขึ้น","ลดแขนลงช้า ๆ"],
  overhead:["ไหล่","หันข้าง วางกล้องต่ำ ให้เห็นมือเหนือศีรษะและสะโพก ไม่ฝืนช่วงไหล่","ถือเหนืออก","ผ่อนแขนไปทางศีรษะ","ดึงกลับเหนืออก"],
  calf:["เข่า–ส้น–ปลายเท้า","กล้องด้านข้างระดับต่ำ ให้เห็นขา ส้น และปลายเท้าเต็ม ๆ ยึดที่พยุงให้มั่น","วางส้น","ยกส้นช้า ๆ","ลดส้น"],
  pull:["ศอก","ตั้งกล้องด้านหน้า ให้เห็นบาร์ถึงเท้า ใช้เฉพาะบาร์ที่เท้ายันพื้นตลอดได้","จับบาร์ ขาช่วยรับน้ำหนัก","ใช้ขาช่วยดึงตัว","ค่อย ๆ ลดตัว"],
  hinge:["สะโพก","หันข้างให้เห็นไหล่ สะโพก เข่า และข้อเท้า","ยืนตรง","พับสะโพกกลับ","ยืนขึ้น"],
  curl:["ศอก","หันข้าง แขนที่อยู่ใกล้กล้องต้องเห็นชัดตลอด","ปล่อยแขนลง","งอศอก","ลดแขน"],
  push:["ศอก","ถ่ายด้านข้าง ให้เห็นทั้งไหล่ ศอก มือ สะโพก และปลายขา","ดันแขนขึ้น","ลดอกเข้าหามือ","ดันกลับ"],
  row:["ศอก","หันข้าง ให้แขนข้างทำงานอยู่ใกล้กล้อง สลับข้างแล้วนับใหม่","ผ่อนแขนลง","ดึงศอกกลับ","ผ่อนแขน"],
  press:["ศอก","ถ่ายจากหน้าเยื้องเล็กน้อย ให้มีพื้นที่เหนือศีรษะ","เริ่มที่ระดับไหล่","ดันขึ้น","ลดลงระดับไหล่"],
  raise:["ไหล่","หันหน้าตรง ให้เห็นทั้งสองมือเมื่อกางแขน","ปล่อยแขนข้างลำตัว","กางถึงช่วงสบาย","ลดแขนลง"],
  bridge:["สะโพก","หันด้านข้าง วางกล้องต่ำให้เห็นไหล่ สะโพก เข่า","นอนชันเข่า","ยกสะโพก","ลดสะโพก"]
};
const angle=(a,b,c)=>{
 const u=[a[0]-b[0],a[1]-b[1]],v=[c[0]-b[0],c[1]-b[1]];
 const div=Math.hypot(...u)*Math.hypot(...v);
 if(div<100)return null;
 return Math.round(Math.acos(Math.min(1,Math.max(-1,(u[0]*v[0]+u[1]*v[1])/div)))*180/Math.PI)
};
const read = (p,w,h)=>{
 if(!p||!(p.visibility>=.5)||!(p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)||!(w>0&&h>0))return null;
 return [p.x*w,p.y*h]
};
const kinematics={
 squat:[23,25,27,11],hinge:[11,23,25,27],bridge:[11,23,25],
 curl:[11,13,15,23],row:[11,13,15,23],push:[11,13,15,23,25],press:[11,13,15,23],
 raise:[23,11,13,15],
 floor:[11,13,15,23],overhead:[23,11,13,15],calf:[25,29,31,23],
 pull:[11,13,15,23,27],split:[23,25,27,11,29,31]
};
// Where a rep starts and where it counts as reached, in degrees of the tracked angle.
export const spans={
 squat:[155,115],split:[145,111],hinge:[155,119],push:[151,108],pull:[143,100],curl:[145,75],row:[145,97],
 floor:[113,151],overhead:[109,139],calf:[96,112],bridge:[139,155],press:[111,151],raise:[29,67]
};
function tiltedFoot(heel,toe){
 return Math.abs(heel[1]-toe[1])>Math.abs(heel[0]-toe[0])*.53
}
export function analyze(id,landmarks,width,height,side) {
 const group=tracks[id];
 if(!group||!landmarks)return null;
 const indices=[...kinematics[group]];
 if(group==="push"&&id!=="kneePush")indices.push(27);
 if(group==="raise")indices.push(12,14,16,24);
 const sides=[0,1].filter(n=>group!=='raise'||!n).map(n=>{
   const ps=indices.map(i=>landmarks[i+n]);
   return {side:n,q:Math.min(...ps.map(p=>p?.visibility??0)),points:ps.map(p=>read(p,width,height))}
 }).filter(s=>(side==null||s.side===side)&&s.points.every(Boolean));
 // Prefer the foot resting flat in a split stance.
 if(group==="split")for(const s of sides){
   const [, , , ,heel,toe]=s.points;
   if(tiltedFoot(heel,toe))s.q-=.5;
 }
 const best=sides.sort((a,b)=>b.q-a.q)[0];
 if(!best)return null;
 const pts=best.points,[a,b,c,d,e,f,g]=pts;
 const x=angle(a,b,c);
 if(x===null)return null;
 const [from,to]=spans[group],opens=to>from;
 let start=opens?x<=from:x>=from,end=opens?x>=to:x<=to,error="",other=null;
 const tilt=(a,b)=>Math.atan2(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))*180/Math.PI;
 // If the secondary check is out of range do not credit the excursion.
 if(group==="squat"){
   if(tilt(d,a)>58||d[1]>=a[1])error="เช็กแนวลำตัวและมุมกล้องก่อนย่อต่อ";
 }else if(group==="split"){
   if(tilt(d,a)>46||d[1]>=a[1]||tiltedFoot(e,f))error="ตรวจเท้าหน้าให้แนบพื้นและกล้องอยู่ด้านข้าง";
 }else if(group==="floor"){
   end&&=c[1]<a[1];
   if(tilt(a,d)<62||c[1]>=b[1]||tilt(b,c)>39)error="นอนหงายให้เห็นศอกชัด จัดข้อมือเหนือศอก";
 }else if(group==="overhead"){
   start&&=x>=68;
   if(tilt(a,b)<62||angle(b,c,d)<122||x<62)error="ให้ศอกงอเล็กน้อย ลำตัวนิ่ง ไม่ฝืนช่วงไหล่";
 }else if(group==="calf"){
   if(a[1]>=b[1]||tilt(a,b)>26||Math.abs(b[0]-c[0])<width*.035||b[1]>c[1]+height*.04||(id==="raise"&&angle(d,a,b)<146)||(id==="seated"&&angle(d,a,b)>126))
     error="ตรวจแนวเข่า วางปลายเท้ากับพื้นและหันข้างให้เห็นส้น";
 }else if(group==="pull"){
   if(tilt(a,d)>26||c[1]>=a[1]||e[1]<=d[1])error="ให้มืออยู่เหนือไหล่ คุมลำตัวและยันเท้าไว้";
 }else if(group==="hinge"){
   if(angle(b,c,d)<122||a[1]>b[1]+10)error="ลองพับจากสะโพก เข่างอเพียงเล็กน้อย";
 }else if(group==="bridge"){
   if(Math.abs(a[0]-c[0])<width*.12)error="หมุนด้านข้างให้เห็นแนวสะโพก";
 }else if(group==="curl"||group==="row"){
   if(group==="curl"&&(tilt(a,d)>23||angle(d,a,b)>37))error="เก็บศอกใกล้ลำตัวและลดการโยกตัว";
   if(group==="row"&&tilt(a,d)<29)error="พับสะโพกแล้วตรึงลำตัวก่อนดึง";
 }else if(group==="press"){
   // The elbow bends little while the dumbbells leave the shoulders, so its height marks the start.
   start&&=b[1]>=a[1]-(d[1]-a[1])*.05;end&&=c[1]<a[1]&&b[1]<a[1];
   if(tilt(a,d)>27||c[1]>b[1])error="ตั้งตัวตรงและให้มืออยู่เหนือศอก";
 }else if(group==="raise"){
   other=angle(pts[7],e,f);
   start&&=other<=from;end&&=other>=to;
   if(other==null||Math.abs(x-other)>26||x>115||other>115||angle(b,c,d)<117||angle(e,f,g)<117)
     error="ยกสองข้างให้สมดุล ศอกอ่อน ไม่เกินแนวไหล่";
 }else if(group==="push"){
   if(angle(a,d,f||e)<147)error="เช็กแนวไหล่ สะโพก และขา ไม่ปล่อยเอวตก";
 }
 const [top,hip]=[11,23].map(i=>read(landmarks[i+best.side],width,height));
 // Signed lean of the trunk, so a swing forward and back adds up.
 const trunk=top&&hip?Math.atan2(top[0]-hip[0],hip[1]-top[1])*180/Math.PI:null;
 return {side:best.side,other,trunk,angle:x,points:pts.slice(0,3),extra:group==='raise'?[e,f,g]:group==='push'?[a,d,f||e]:group==='squat'||group==='split'?[d,a]:group==='overhead'?[c,d]:[a,d].filter(Boolean),zone:error?'bad':start?'start':end?'end':'mid',error};
}
const jointNames={11:"ไหล่",13:"ศอก",15:"ข้อมือ",23:"สะโพก",25:"เข่า",27:"ข้อเท้า",29:"ส้นเท้า",31:"ปลายเท้า"};
export function missing(id,landmarks){
 const gone=[0,1].map(n=>[...new Set(kinematics[tracks[id]])].filter(i=>!read(landmarks[i+n],1,1)).map(i=>jointNames[i]));
 return gone.sort((a,b)=>a.length-b.length)[0];
}
// Squats and lunges can also be read from how far the hips drop, so loose trousers, a front view
// or feet outside the picture do not stop the count. Distances are in standing trunk lengths.
// shortcut: thigh and shin are taken as .85 of the trunk, so the angle only drives the range bar.
export function makeHips(id){
 const usable=["squat","split"].includes(tracks[id]),leg=.85;
 let base=null,still=null;
 return (landmarks,width,height,now)=>{
  if(!usable||!landmarks)return null;
  const mid=(i,least)=>{
   const [a,b]=[landmarks[i],landmarks[i+1]];
   if(!a||!b||Math.max(a.visibility,b.visibility)<least)return null;
   const p=[(a.x+b.x)/2*width,(a.y+b.y)/2*height];
   return p[0]>=0&&p[0]<=width&&p[1]>=0&&p[1]<=height?p:null
  };
  const top=mid(11,.5),hip=mid(23,.3);
  if(!top||!hip||top[1]>=hip[1]){base=still=null;return null}
  const trunk=Math.hypot(top[0]-hip[0],top[1]-hip[1]);
  if(trunk<height*.08){base=still=null;return null}
  // Standing taller, or closer to the camera, sets a new standing height.
  if(!base||base.y-hip[1]>.02*base.trunk||trunk>base.trunk*1.2)base={y:hip[1],top:top[1],trunk};
  let drop=(hip[1]-base.y)/base.trunk;
  const zone=()=>drop<=.09?"start":drop>=.28?"end":"mid";
  // Someone who moved and now stands still is standing, not halfway down.
  if(!still||Math.abs(hip[1]-still.y)>.05*base.trunk)still={y:hip[1],at:now};
  if(zone()!=="start"&&now-still.at>(zone()==="end"?8000:3000)){base={y:hip[1],top:top[1],trunk};still=null;drop=0}
  // The hips alone moving is a wrong reading: the shoulders go down with them.
  const error=drop>=.28&&(top[1]-base.top)/base.trunk<drop*.4?"ยืนให้เห็นไหล่กับสะโพกชัด แล้วเริ่มใหม่":"";
  const angle=Math.round(2*Math.asin(Math.max(.3,1-Math.max(0,drop)/(2*leg)))*180/Math.PI);
  const shoulders=Math.abs(landmarks[11].x-landmarks[12].x)*width;
  return {side:2,hip:true,front:shoulders>trunk*.42,angle,other:null,trunk:null,points:[top,hip],extra:[],zone:error?"bad":zone(),error};
 }
}
// Require consecutive samples at each end and a visible transition in both
// directions. A lost limb, camera change or long gap cancels an unfinished rep.
export function makeCounter(){
 let low,high;
 let side=null,phase=0,candidate='',seen=0,since=0,last=0,moving=false,started=0,pivot=0,readySpoken=false;
 function reset(){side=null;phase=seen=0;candidate='';moving=false;last=0}
 return {
  reset,
  get side(){return side},
  get phase(){return phase},
  update(info,now){
   if (!info||info.zone==='bad'||(side!=null&&info.side!==side)||(last&&(now-last>680||now<=last))){
     reset();return {status:info?.error||"กลับท่าเริ่มให้เห็นชัดอีกครั้ง"}
   }
   last=now;
   if(candidate===info.zone)seen++;
   else {candidate=info.zone;seen=1;since=now;}
   if(info.zone==='mid'&&phase) moving=true;
   if(phase&&Number.isFinite(info.angle)){low=Math.min(low,info.angle);high=Math.max(high,info.angle)}
   // A partial excursion that returns to its initial end cannot count later.
   if(phase===1&&candidate==='start'){
     moving=false;started=now;low=high=info.angle;
   }
   if(phase===2&&candidate==='end')moving=false;
   if(seen<2||now-since<80)return {};
   if(!phase&&candidate==='start'){
     phase=1;side=info.side;started=now;low=high=info.angle;
     const cue=!readySpoken?'sighted':null; readySpoken=true;
     return {cue};
   }
   if(phase===1&&candidate==='end'){
     if(!moving||now-started<300){reset();return {cue:"slow",status:"ขยับช้าลงแล้วเริ่มใหม่"}}
     phase=2;pivot=now;moving=false;
   } else if(phase===2&&candidate==='start'){
     if(!moving||now-pivot<300||now-started<950){reset();return {cue:"slow",status:"ขยับช้าลงแล้วเริ่มใหม่"}}
     const cycle=Number.isFinite(low)&&high>low?{seconds:Math.round((now-started)/10)/100,minAngle:low,maxAngle:high}:undefined;
     phase=1;started=now;moving=false;low=high=info.angle;
     return {rep:true,cycle}
   }
   return {}
  }
 }
}
