import {test} from "node:test";
import assert from "node:assert/strict";
import {fresh,shift,validate} from "../src/store.js";
import {review,bodyWeights,target,isAdult,showBulk,estimate,withAim,aim} from "../src/bulk.js";
import {planned,mealValue,consumedToday} from "../src/food.js";
import {aroundSet,samplesBetween,summarizePulse,addCycle} from "../src/sensors.js";
import {makeCounter} from "../src/pose.js";

test('all seven larger meal examples include their extras once, meeting the protein brief',()=>{
 for(let day=0;day<7;day++){
    const base=planned(day,false),plus=planned(day,true);
    const add=mealValue({boost:day});
    assert.ok(plus.protein<=145&&plus.protein>=115);
    assert.equal(base.protein+add.protein,plus.protein);
    assert.equal(plus.low,base.low+add.low);
    assert.equal(plus.high,base.high+add.high);
    assert.ok(add.low>=400&&plus.min>base.min&&plus.max>base.max)
 }
 const totals=consumedToday([{boost:0,portions:.5},{labelKcal:230,labelProtein:5}]);
 assert.deepEqual(totals,{low:450,high:473,protein:10});
});
test('no assumed age, mass or calorie target. Optional adult confirmation and manual baseline',()=>{
 let p=fresh().profile;
 assert.equal(p.kg,null); assert.equal(p.age,null);
 assert.equal(target(p),null); assert.equal(isAdult(p),false);
 p.planBase=2600;assert.equal(target(p),null);
 p.adult=true;p.bulk=true; assert.deepEqual(target(p),{base:2600,added:260,kcal:2860,protein:null,guess:false,light:false});
 p.age=17; assert.equal(target(p),null);assert.ok(!showBulk(p));
 p.age=18;p.surplus=5;assert.equal(target(p).kcal,2730);
 p.bulk=false;assert.equal(target(p).kcal,2600)
})
test('daily targets follow the goal, stay above resting energy and never cut someone already light',()=>{
 const p={...fresh().profile,kg:80,height:180,age:30,sex:"m",days:3};
 assert.equal(estimate(p),2580); // (800 + 1125 - 150 + 5) x 1.45
 assert.deepEqual([target(p).kcal,target(p).protein],[2580,128]);
 const bulk=target(withAim(p,"bulk")),cut=target(withAim(p,"cut"));
 assert.deepEqual([bulk.kcal,bulk.protein,cut.kcal,cut.protein],[2838,144,2193,160]);
 for(const sex of ["f","m",undefined])for(const kg of [45,60,90,160])for(const height of [150,175,200])for(const age of [18,45,80]){
  const body={...withAim(p,"cut"),sex,kg,height,age},t=target(body),rest=10*kg+6.25*height-5*age+({m:5,f:-161}[sex]??-78);
  assert.ok(t.kcal>=Math.min(t.base,Math.max(rest,1200))-1&&t.added<=0,JSON.stringify(body));
  if(kg/(height/100)**2<18.5)assert.ok(t.added===0&&t.light);
  assert.ok(t.protein<=2*27*(height/100)**2+1);
 }
 assert.equal(target({...p,age:17}),null);
 for(const way of ["bulk","cut","keep"])assert.equal(aim(withAim(p,way)),way);
 // Changing the food goal keeps the court day of an older plan.
 assert.equal(withAim({place:"gym"},"cut").cardio,"ball");
})
test('stable 14-day intake estimate is optional. Reject incomplete food records, weight drift and stale weights',()=>{
 let d=fresh(),today='2026-02-15';
 d.completeDays=[];d.weights=[];d.profile.adult=true;
 for(let i=0;i<14;i++){
   const date=shift(today,-i);
   d.completeDays.push(date);
   d.meals.push({date,labelKcal:2200,labelProtein:120});
   if(i%7<4)d.weights.push({date,kg:73});
 }
 d.weights.push({date:shift(today,-16),kg:50},{date:shift(today,2),kg:75});
 const r=review(validate(d),today);
 assert.equal(r.proposal,2200);assert.equal(target(d.profile),null);
 assert.equal(r.percent,0);assert.equal(r.weights.length,9);
 d.completeDays.pop(); assert.equal(review(d,today).proposal,undefined);
 d.completeDays.push(shift(today,-13));
 d.weights[0].kg+=2;assert.equal(review(d,today).proposal,undefined);
 d.weights.shift();assert.equal(review(d,today).percent,null);
 d.checks.push({date:today,kg:73});assert.equal(review(d,today).proposal,2200);
 d.weights.push({date:today,kg:73.5});assert.equal(bodyWeights(d,today).at(-1)[1],73.5);
 d.profile.age=16;assert.equal(review(d,today).proposal,undefined);
})
test('import rejects false calorie fields, camera payloads and out-of-range weight or surplus',()=>{
 const date="2026-02-01";
 for(const entry of [{boost:14,portions:1},{boost:0,portions:0},{labelKcal:20,labelProtein:40},{id:0,photo:'jpeg'},{labelKcal:1,labelProtein:0,boost:2}]){
  const d=fresh();d.meals.push({date,...entry});assert.throws(()=>validate(d));
 }
 for(const profile of [{surplus:60},{planBase:-5},{adult:'true'}]){
  const d=fresh();Object.assign(d.profile,profile);assert.throws(()=>validate(d))
 }
 const d=fresh();d.weights=[{date,kg:0}];assert.throws(()=>validate(d));
})
test('pulse uses measured values, stays in session, shows gaps and never fabricates one minute readings',()=>{
 const samples=[-31,-22,12,51,58,68,77,150].map((s,i)=>({at:100000+s*1000,bpm:110+i}));
 const window=samplesBetween(samples,78000,168000);
 assert.deepEqual(window,samples.slice(1,6));assert.equal(summarizePulse([]),null);
 assert.deepEqual(summarizePulse(window),{n:5,min:111,max:115,avg:113});
 assert.deepEqual(aroundSet(window,100000),{saved:samples[1],later:samples[4]});
 assert.equal(aroundSet(window,100000,150000).later,undefined);
 assert.equal(aroundSet([samples[0],samples.at(-1)],100000).saved,undefined);
 assert.deepEqual(aroundSet(window,null),{});
})
test('rep range excludes time waiting at rest, abandoned excursions, lost visibility and failed form',()=>{
 const c=makeCounter();let now=0,form;
 function read(zone,n,angle){
  for(let i=0;i<n;i++){
    const result=c.update({zone,side:0,angle},now+=125);
    if(result.rep)form=addCycle(form,result.cycle)
  }
 }
 read('start',5,170);read('mid',1,138);read('start',4,170);read('end',4,88);read('mid',2,131);read('start',6,169);
 assert.equal(form,undefined);
 for(let i=0;i<2;i++){
   read('start',120,172);read('mid',2,135);read('end',3,103-i);read('mid',2,129);read('start',3,168)
 }
 assert.equal(form.cycles,2);assert.equal(form.minAngle,102);assert.equal(form.maxAngle,172);
 assert.ok(form.seconds<3&&form.seconds>2)
});

import {progressFor} from '../src/weights.js'
test('same-exercise timeline preserves units, manual corrections and measured tempo independently',()=>{
 const events=[{end:2,sets:[{id:"curl",reps:8,kg:4},{id:"raise",reps:10,kg:0}]},{end:1,sets:[{id:"curl",reps:7,kg:3,form:{cycles:6,seconds:12}},{id:"curl",reps:6,kg:3,form:{cycles:6,seconds:18}}]}];
 const [earlier,later]=progressFor(events,"curl");
 assert.deepEqual(earlier,{end:1,sets:2,reps:13,peak:3,cycles:12,tempo:2.5});
 assert.deepEqual(later,{end:2,sets:1,reps:8,peak:4,cycles:0,tempo:null});
 assert.equal(events[0].end,2)
});
