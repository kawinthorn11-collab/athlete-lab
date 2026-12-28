import {test} from 'node:test';
import assert from 'node:assert/strict';
import {useUnit,toKg,shown,weightNote,loadAdvice} from '../src/weights.js';
import {dose} from '../src/training.js';

test('pounds come back exactly as typed and never change the kilogram log',t=>{
 t.after(()=>useUnit('kg'));
 useUnit('kg');assert.equal(toKg(22.5),22.5);assert.equal(shown(22.5),22.5);
 useUnit('lb');
 for(let lb=0;lb<=1102;lb+=.25)assert.equal(shown(toKg(lb)),lb);
 assert.equal(toKg(null),null);assert.equal(shown(20),44.09);
 assert.match(weightNote('barRdl',toKg(135),toKg(45)),/45 \+ .* 45 × 2 = 135 ปอนด์/);
 assert.match(weightNote('press',toKg(25)),/25 ปอนด์\/มือ × 2 = รวม 50 ปอนด์/);
});
test('the next step is a whole step in the unit on screen, still at most ten percent',t=>{
 t.after(()=>useUnit('kg'));
 for(const unit of ['kg','lb']){
  useUnit(unit);
  const max=Number(dose(2,false).reps.split('–')[1]),plan=dose(2,false);
  const set=()=>({id:'squat',reps:max,kg:toKg(50),rir:plan.rir+1,checked:true});
  const log=[1,2].map(()=>({week:2,easy:false,sets:Array.from({length:plan.sets},set)}));
  const advice=loadAdvice('squat',log,2,false,toKg(5));
  assert.equal(shown(advice.next),55,unit);assert.match(advice.text,unit==='lb'?/55 ปอนด์/:/55 กก\./);
  assert.equal(loadAdvice('squat',log,2,false,toKg(6)).next,undefined);
 }
});
