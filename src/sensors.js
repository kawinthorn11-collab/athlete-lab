// Correlate explicit timestamps only. No interpolation, source inference or zones.
export function samplesBetween(sorted,start,end) {
  function bound(time,include){
    let lo=0,hi=sorted.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(sorted[mid].at<time||(include&&sorted[mid].at===time))lo=mid+1;
      else hi=mid
    }
    return lo
  }
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return [];
  return sorted.slice(bound(start,false),bound(end,true));
}
export function summarizePulse(readings) {
  if(!readings.length)return null;
  let min=Infinity,max=-Infinity,total=0;
  for(const {bpm} of readings){
    min=Math.min(min,bpm);max=Math.max(max,bpm);total+=bpm
  }
  return {min,max,avg:Math.round(total/readings.length),n:readings.length};
}
export function aroundSet(readings,at,next=Infinity) {
  if(at==null||!readings.length)return {};
  const saved=samplesBetween(readings,at-30000,at).at(-1);
  // Require a measured sample near the one-minute mark in the same workout.
  const later=samplesBetween(readings,at+50000,Math.min(next-1,at+70000))
    .sort((a,b)=>Math.abs(a.at-at-60000)-Math.abs(b.at-at-60000))[0];
  return {saved,later}
}
export function addCycle(prev,cycle){
 if(!cycle||cycle.seconds<.1||cycle.seconds>3600||cycle.maxAngle<=cycle.minAngle)return prev;
 if(!prev)return {...cycle,cycles:1};
 return {
   cycles:prev.cycles+1,
   seconds:Math.round((prev.seconds+cycle.seconds)*100)/100,
   minAngle:Math.min(prev.minAngle,cycle.minAngle),
   maxAngle:Math.max(prev.maxAngle,cycle.maxAngle)
 }
}
// A short, quiet confirmation for each detected cycle. No microphone needed.
let ctx;
export function unlockTone() {
 try{
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)return false;
   if(!ctx||ctx.state==="closed")ctx=new Context();
   if(ctx.state==="suspended")void ctx.resume().catch(()=>{});
   return true;
 }catch{return false;}
}
export function repFeedback(){
 try{
   if(!ctx||ctx.state!=="running")return false;
   const pulse=ctx.createOscillator(),vol=ctx.createGain(),t=ctx.currentTime;
   pulse.frequency.value=740;
   vol.gain.setValueAtTime(0,t);
   vol.gain.linearRampToValueAtTime(.065,t+.007);
   vol.gain.exponentialRampToValueAtTime(.0001,t+.079);
   pulse.connect(vol).connect(ctx.destination);
   pulse.start(t);pulse.stop(t+.08);
   return true;
 }catch{return false}
}
export function releaseTone(){
 const old=ctx;ctx=null;
 if(old&&old.state!=="closed")void old.close().catch(()=>{});
}
