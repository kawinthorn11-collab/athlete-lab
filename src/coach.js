// One static package for every visitor. Playing a specific drill never sends
// the exercise name, voice preferences or session state to a server.
export const studio = "studio-us";
const player = new Audio();
let recordings,
  url,
  sequence = 0;
let loading;
// Large, and the coach starts muted: fetched when a voice may be needed. sw.js keeps it for offline use.
export const loadCoach = () =>
  (loading ??= fetch("./coach.json", { credentials: "omit" })
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .then((data) => {
      recordings = data;
    })
    .catch(() => {
      loading = undefined; // Try again next time.
    }));
function releaseClip() {
  player.onended = player.onerror = null;
  if (url) URL.revokeObjectURL(url);
  url=undefined;
}
export function stopVoice() {
  sequence++;
  window.speechSynthesis?.cancel();
  player.pause();
  releaseClip();
}
export async function playClip(ids, rate, notify) {
  stopVoice();
  const requested = sequence, queue=[].concat(ids);
  if (!recordings) await loadCoach();
  if (requested !== sequence) return;
  if (!queue.length || queue.some(id=>!recordings?.[id]))
    return notify("ไม่มีคลิปในเครื่อง เปิดออนไลน์เพื่อโหลดอีกครั้ง หรือเลือกเสียง TTS");
  // Reuse the media element activated by a tap for the entire routine.
  const failed=()=>{
    if (requested !== sequence) return;
    stopVoice();
    notify("เล่นเสียงไม่ได้ ลองแตะโค้ชอีกครั้งเมื่อเปิดหน้าจอ");
  };
  const next=async()=>{
    if(requested!==sequence)return;
    releaseClip();
    if(!queue.length)return;
    try {
      const id=queue.shift();
      const bytes=Uint8Array.from(atob(recordings[id]), c=>c.charCodeAt(0));
      url=URL.createObjectURL(new Blob([bytes], {type:"audio/mpeg"}));
      player.dataset.cue=id;
      player.src=url;
      player.preservesPitch=true;
      player.defaultPlaybackRate=player.playbackRate=rate;
      player.onended=next;
      player.onerror=failed;
      await player.play();
    } catch { failed(); }
  };
  await next();
}

let lock, pending, wanted=false;
function showLock(message){
  const label=document.querySelector('#wakeState');
  if(label)label.textContent=message;
}
// Background tabs and OS energy settings can revoke a wake lock at any time.
export async function keepAwake(on) {
  wanted=Boolean(on&&!document.hidden);
  if(!wanted){
    const old=lock; lock=undefined;
    await old?.release().catch(()=>{});
    return;
  }
  if(!navigator.wakeLock?.request)return showLock('ระบบไม่รองรับการเปิดจอค้าง');
  if(lock&&!lock.released)return showLock("เปิดจอค้างอยู่");
  if(pending)return;
  pending=true;
  try{
    const current=await navigator.wakeLock.request('screen');
    if(!wanted){await current.release();return;}
    lock=current;
    current.addEventListener('release',()=>{
      if(lock!==current)return;
      lock=undefined;
      if(wanted)showLock('ระบบยกเลิกการเปิดจอค้างแล้ว');
    },{once:true});
    showLock('เปิดจอค้างอยู่');
  }catch{showLock('เปิดจอค้างไม่ได้ ตรวจโหมดประหยัดพลังงาน');}
  finally{pending=false;}
}
// The Web Speech API has no reliable gender or age field. Only rank names
// that match known US English voices and always expose the preview.
const priority = [
  "evan",
  "aaron",
  "nathan",
  "alex",
  "tom",
  "reed",
  "rocko",
  "eddy",
  "david",
  "guy",
  "fred",
];
export function rankVoice(v) {
  if (!/^en[-_]us$/i.test(v.lang)) return 200;
  const n = priority.findIndex((x) =>
    v.name
      .toLowerCase()
      .split(/[^a-z]+/)
      .includes(x),
  );
  return n < 0 ? 100 : n;
}
