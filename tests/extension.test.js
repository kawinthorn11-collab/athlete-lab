import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {createHash} from 'node:crypto';
import {tracks,makeCounter,analyze} from '../src/pose.js';
import {loadAdvice,weightNote,loadType} from '../src/weights.js';
import {food,mealValue,consumedToday,kcal} from '../src/food.js';
import {fresh,validate} from '../src/store.js';
import {exercises,alternatives,available} from '../src/training.js';
import {referenceVectors,digests} from '../src/reference-vectors.js';
import {tags} from '../src/reference-tags.js';
import {script} from '../src/cues.js';
import {referenceResults} from '../scripts/jev.mjs';

test("count once on a full cycle only, start and end require stable samples",()=>{
 const counter=makeCounter();
 let t=0,reps=0;
 const phase=(zone,n=3,side=0)=>{
  for(let i=0;i<n;i++){
   const update=counter.update(zone?{zone,side}:null,t+=130);
   if(update.rep)reps++;
  }
 }
 phase('mid');phase('end');phase('start',24);phase('mid');phase('start');
 assert.equal(reps,0);
 phase('mid');phase('end',9);phase('mid');phase('start',50);
 assert.equal(reps,1);
 for(const invalid of ['bad',null,'side','gap','missing']){
   phase('start');phase('mid');phase('end');
   if(invalid==='side')phase('end',1,1);
   else if(invalid==='gap')t+=1000;
   else if(invalid==='missing'){phase('start');continue;}
   else phase(invalid,1);
   phase('mid');phase('start');
 }
 assert.equal(reps,1);
 phase('mid');phase('end',1);phase('mid');phase('start');
 assert.equal(reps,1);
 counter.reset();
 phase('start',2);phase('mid',1);phase('end',2);phase('mid',1);phase('start',2);
 assert.equal(reps,1);
 phase('start');phase('mid');phase('end');phase('mid');phase('start');
 assert.equal(reps,2);
});
function body(group,stage,id){
 const landmarks=[];
 const put=(i,x,y)=>{landmarks[i]={x:x/600,y:y/480,visibility:.95}};
 const a=(start,end)=>start+(end-start)*stage;
 const rotate=(i,[x,y],angle,length)=>put(i,x+length*Math.cos(angle*Math.PI/180),y+length*Math.sin(angle*Math.PI/180))
 put(11,300,180);put(23,300,305);
 if(group==="squat"||group==="split"){
   put(25,300,300);put(27,300,400);
   const ang=(-90-stage*82)*Math.PI/180;
   put(23,300+90*Math.cos(ang),300+90*Math.sin(ang));put(11,300+90*Math.cos(ang)+20,190+90*Math.sin(ang));
   if(group==="split"){put(29,300,400);put(31,341,400)}
 }else if(group==="floor"){
   put(23,415,260);put(11,300,260);
   const rad=-stage*Math.PI/2;
   const x=300+68*Math.cos(rad),y=260+68*Math.sin(rad);
   put(13,x,y);put(15,x,y-68)
 }else if(group==="overhead"){
   put(23,415,260);put(11,300,260);
   rotate(13,[300,260],-90-65*stage,70);
   rotate(15,[300,260],-90-65*stage,139)
 }else if(group==="calf"){
   put(25,300,314);put(23,id==="seated"?198:300,id==="seated"?314:181);
   put(29,300,421-31*stage);put(31,346,421);
 }else if(group==="pull"){
   put(27,298,430);
   const rad=a(-88,23)*Math.PI/180;
   const x=300+70*Math.cos(rad),y=180+70*Math.sin(rad);
   put(13,x,y);put(15,x,y-85);
 }else if(group==="curl"){
   put(13,300,250);rotate(15,[300,250],a(90,-30),65);
 }else if(group==="row"){
   put(23,155,212);put(13,300,240);rotate(15,[300,240],a(90,-5),69);
 }else if(group==="press"){
   put(13,370,180);rotate(15,[370,180],a(-90,-15),80);
   if(stage===1){put(13,300,115);put(15,302,39)}
 }else if(group==="raise"){
   put(12,420,180);put(24,420,305);
   rotate(13,[300,180],a(94,180),69);rotate(15,[300,180],a(94,180),130);
   rotate(14,[420,180],a(86,0),69);rotate(16,[420,180],a(86,0),130);
 }else if(group==="bridge"){
   put(23,230,200);put(11,128,200);rotate(25,[230,200],a(-69,0),100);
 }else if(group==="hinge"){
   put(25,300,370);put(27,300,450);rotate(11,[300,305],a(-90,-10),110)
 }else if(group==="push"){
   put(13,300,250);rotate(15,[300,250],a(90,0),70);
   put(23,200,210);put(25,110,237);put(27,40,258)
 }
 return landmarks
}
test('shoulder press starts with the elbow back at shoulder height. Half reps held above it never count',()=>{
 // Elbow and wrist offsets from the shoulder, in torso lengths, measured by the bundled model on the staged photos.
 const pose=(ex,ey,wx,wy)=>{
   const pts=body('press',0),put=(i,x,y)=>{pts[i]={x:x/600,y:y/480,visibility:.95}};
   put(13,300+ex*125,180-ey*125);put(15,300+wx*125,180-wy*125);
   return pts
 };
 const racked=pose(.25,-.23,.3,.21),lifting=pose(.45,.09,.4,.53),top=pose(.1,.42,.12,.85);
 const count=frames=>{
   const c=makeCounter();let now=0,reps=0;
   for(const f of frames)for(let i=0;i<5;i++)if(c.update(analyze('press',f,600,480),now+=125).rep)reps++;
   return reps
 };
 assert.deepEqual([racked,lifting,top].map(f=>analyze('press',f,600,480).zone),['start','mid','end']);
 assert.ok(analyze('press',lifting,600,480).angle<=111);
 assert.equal(count([racked,lifting,top,lifting,racked]),1);
 const partway=pose(.3,.25,.25,.75);
 assert.equal(count([lifting,partway,top,partway,lifting,partway,top,partway,lifting]),0);
});
test('24 scan paths recognize both endpoints, require visible joints and reject missing bodies',()=>{
 assert.equal(Object.keys(tracks).length,24);
 for(const [id,group] of Object.entries(tracks)){
   const counter=makeCounter();
   let now=0,reps=0;
   for(const f of [0,.5,1,.5,0]){
      const pts=body(group,f,id);
      const reading=analyze(id,pts,600,480);
      assert.equal(reading?.zone,f===0?'start':f===1?'end':'mid',id+' '+JSON.stringify(reading));
      for(let j=0;j<4;j++)if(counter.update(reading,now+=125).rep)reps++;
      pts[group==="calf"?29:11].visibility=.2;assert.equal(analyze(id,pts,600,480),null);
   }
   assert.equal(reps,1,id);
   assert.equal(analyze(id,[],600,480),null)
 }
 assert.equal(analyze('deadbug',[],600,480),null);
 const bad=body("squat",1);
 bad[11].x=.95;assert.equal(analyze("squat",bad,600,480).zone,'bad')
})
test('previous results must satisfy safety checks twice before a modest load change',()=>{
 assert.equal(loadType('barRow'),'bar')
 assert.equal(loadType('row'),'side')
 assert.equal(loadType('pullover'),'single')
 assert.equal(loadType('floor'),'pair')
 assert.match(weightNote("barRdl",30,10),/ข้างละ 10 × 2/)
 assert.match(weightNote("curl",4.5),/รวม 9/)
 assert.match(weightNote("barcurl",5,8),/ต่ำกว่า/)
 assert.equal(loadType("air"),"body")
 const session={week:1,easy:false,sets:Array.from({length:2},()=>({id:'floor',kg:5,reps:10,rir:4,checked:true}))}
 assert.equal(loadAdvice("floor",[],1,false,.5).next,undefined)
 assert.equal(loadAdvice("floor",[session],1,false,.5).next,undefined)
 const list=[session,structuredClone(session)]
 assert.equal(loadAdvice("floor",list,1,false,.5).next,5.5)
 assert.equal(loadAdvice("floor",list,1,false,1).next,undefined)
 assert.equal(loadAdvice("floor",list,1,true,.5).next,undefined)
 assert.equal(loadAdvice("floor",list,4,false,.5).next,undefined)
 list[1].sets[1].checked=false
 assert.equal(loadAdvice("floor",list,1,false,.5).next,undefined)
 list[1].sets[1].checked=true;list[1].sets[1].rir=null;
 assert.equal(loadAdvice("floor",list,1,false,.5).next,undefined)
})
test('one-move sessions and corrected sets pass backup validation without a made-up RIR',()=>{
 const now=Date.now(),d=fresh();
 d.active={kind:'Q',week:1,easy:false,start:now,list:['squat'],since:now,elapsed:0,part:"sets",index:0,phaseAt:0,draft:["","",""],restEnd:75000,warnedAt:75000,sets:[{id:'squat',reps:8,kg:3,index:0,rir:null,counted:true}]}
 assert.ok(validate(d));d.active.index=1;assert.throws(()=>validate(d));d.active.index=0;d.active.kind='A';assert.throws(()=>validate(d))
})
test('food bounds and legacy backups, no stored photo input in meals',()=>{
 assert.equal(kcal.length,food.length);
 const d=fresh();
 for(const [id,recipe] of food.entries()){
   const value=mealValue({id});
   assert.ok(value.low>0&&value.high>=value.low&&value.protein===recipe[2]);
 }
 const before=mealValue({id:7}),after=mealValue({id:7,portions:.5,extraOil:1,extraRice:100,extraEgg:1});
 assert.equal(after.low,before.low*.5+245)
 assert.equal(after.protein,29.4);
 assert.equal(consumedToday([{id:7},{id:7,portions:.5}]).protein,61.5)
 d.meals=[{id:7,date:'2026-01-01'}];assert.ok(validate(d))
 for(const value of [{portions:0},{extraOil:-1},{id:28},{photo:'data:image'},{extraRice:999},{extraEgg:8}]){
    d.meals[0]={id:7,date:'2026-01-01',...value};assert.throws(()=>validate(d))
 }
})
test('all alternatives honor gym evidence and home equipment',()=>{
 assert.equal(Object.keys(exercises).length,84)
 for(const [key,move] of Object.entries(exercises)){
  assert.ok(script[key]&&script['next_'+key]&&move[3]&&move[4])
  for(const place of ['gym','home'])for(const gear of [[],['bar'],['db'],['pull'],['db','bar','pull']]){
   const subs=alternatives(key,place,gear);assert.ok(subs.length,key)
   assert.ok(subs.every(i=>i!==key&&available(i,place,gear)))
  }
 }
})
test("image reference set, model integrity, missing target suppresses box",()=>{
 assert.equal(Object.keys(tags).length,40)
 assert.equal(Object.keys(referenceVectors).length,138)
 for (const v of Object.values(referenceVectors))assert.equal(atob(v).length,1024)
 const files=["docs/gallery.json","vendor/embed.tflite"]
 files.forEach((name,i)=>assert.equal(createHash('sha256').update(read(name)).digest("hex"),digests[i]))
 assert.equal(tags.home.object,undefined);assert.equal(tags.rest.object,undefined);
 const synthetic={body:{questions:{view0_edible:{type:'noul'},view0_object:{type:'box'}}},keys:['none']}
 const response={model:'jev-1.14.0',answers:{view0_edible:{type:'noul',noul:.01},view0_object:{type:'box',confidence:.98,box:{left:.2,right:.6,top:.3,bottom:.4}}}}
 assert.equal(referenceResults(synthetic,response).none.object,undefined)
 response.answers.view0_object.box.left=1.2;assert.throws(()=>referenceResults(synthetic,response))
})

import {poseAt} from "../src/figures.js";
test("every supported exercise illustration agrees with both scanner endpoints",()=>{
 for(const id of Object.keys(tracks)){
  const observed=new Set();
  for(const t of [0,1]){
   const pts=poseAt(id,t),v=[];
   for(const [j,k] of Object.entries({11:1,23:2,25:3,27:4,29:4,31:5,13:6,15:7})){
    v[j]={x:pts[k][0]/200,y:pts[k][1]/150,visibility:.92};
   }
   if(id==="sideRaise"){
    v[11].x-=.075;v[23].x-=.04;
    for(const i of [11,13,15,23])v[i+1]={...v[i],x:1-v[i].x}
   }
   observed.add(analyze(id,v,200,150)?.zone)
  }
  assert.deepEqual(observed,new Set(["start","end"]),id)
 }
})
