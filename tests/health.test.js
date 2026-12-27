import {test} from "node:test";
import assert from "node:assert/strict";
import {fresh,validate,parseHealth} from "../src/store.js";
import {mergeHealth,recentDays,average,healthPlot,healthInfo} from "../src/health.js";

const at=Date.UTC(2026,5,10,5);
const file=(extra={})=>({format:"athlete-lab-health-1",at,metrics:{rhr:{source:"Watch",at:at-9000,days:[{date:"2026-06-08",value:61},{date:"2026-06-10",value:59.5}]}},workouts:[{start:at-7200000,end:at-3600000,kind:"เวท",source:"Athlete Lab"}],pulse:[{at:at-7000000,bpm:118}],...extra});
const read=x=>parseHealth(JSON.stringify(x));

test("health file keeps measured values, sources and times only",()=>{
 const d=read(file());
 assert.equal(d.metrics.rhr.days[1].value,59.5);assert.equal(d.workouts[0].kcal,undefined);
 const day=d=>({source:"x",at,days:d});
 for(const bad of [
  {format:"athlete-lab-1"},{at:Date.now()+86400000},{url:"https://example.com"},
  {metrics:{vo2:day([])}},{metrics:{rhr:day([])}},
  {metrics:{rhr:day([{date:"2026-06-08",value:0}])}},{metrics:{sleep:day([{date:"2026-06-08",value:25}])}},
  {metrics:{rhr:day([{date:"2569-06-08",value:60}])}},
  {metrics:{rhr:day([{date:"2026-06-08",value:60},{date:"2026-06-08",value:61}])}},
  {workouts:[{start:at,end:at-1,kind:"เวท",source:"x"}]},
  {pulse:[{at,bpm:300}]},{pulse:[{at,bpm:90},{at,bpm:91}]},
  {metrics:{},workouts:[],pulse:[]},
 ])assert.throws(()=>read(file(bad)),JSON.stringify(bad));
 assert.throws(()=>parseHealth("<xml/>"));
});
test("health is optional in the journal, so every older backup still opens",()=>{
 assert.equal(validate(fresh()).health,undefined);
 const {pulse,format,...health}=read(file());
 assert.deepEqual(validate({...fresh(),health}).health,health);
});
test("newer exports replace a day, older ones only fill gaps, repeats change nothing",()=>{
 const {pulse,format,...first}=read(file());
 const later=structuredClone(first);later.at+=86400000;later.metrics.rhr.source="Ring";
 later.metrics.rhr.days=[{date:"2026-06-10",value:58},{date:"2026-06-11",value:60}];
 const both=mergeHealth(first,later);
 assert.deepEqual(both.metrics.rhr.days.map(d=>d.value),[61,58,60]);
 assert.deepEqual(mergeHealth(later,first),both);assert.deepEqual(mergeHealth(both,later),both);
 assert.equal(both.metrics.rhr.source,"Ring");assert.equal(both.workouts.length,1);
 assert.deepEqual(first.metrics.rhr.days.length,2);
});
test("7 and 30 day windows keep gaps and leave the unfinished day out of totals",()=>{
 const days=[{date:"2026-05-12",value:9000},{date:"2026-06-04",value:4000},{date:"2026-06-10",value:100}];
 assert.equal(recentDays(days,7,"2026-06-10").length,2);assert.equal(recentDays(days,30,"2026-06-10").length,3);
 assert.deepEqual(average("steps",days.slice(1),at),{n:1,value:4000});
 assert.deepEqual(average("rhr",days.slice(1),at),{n:2,value:2050});
 assert.equal(average("steps",days.slice(2),at),null);
 const svg=healthPlot(days.slice(1),7,true,"2026-06-10");
 assert.equal(svg.match(/<rect/g).length,2);assert.ok(!/NaN|Infinity/.test(svg));
 assert.ok(!/NaN|Infinity/.test(healthPlot([{date:"2026-06-10",value:0}],7,true,"2026-06-10")));
 assert.equal(Object.keys(healthInfo).length,7);
});
