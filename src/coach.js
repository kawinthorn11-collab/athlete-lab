// One static package for every visitor. Playing a specific drill never sends
// the exercise name, voice preferences or session state to a server.
export const studio = "studio-us";
const player = new Audio();
let recordings,
  url,
  sequence = 0;
const loading = fetch("./coach.json", { credentials: "omit" })
  .then((r) => {
    if (!r.ok) throw Error();
    return r.json();
  })
  .then((data) => {
    recordings = data;
  })
  .catch(() => {});
export function stopVoice() {
  sequence++;
  window.speechSynthesis?.cancel();
  player.pause();
  if (url) {
    URL.revokeObjectURL(url);
    url = undefined;
  }
}
export async function playClip(id, rate, notify) {
  stopVoice();
  const requested = sequence;
  if (!recordings) await loading;
  if (requested !== sequence) return;
  if (!recordings?.[id])
    return notify("ไม่มีคลิปในเครื่อง เปิดออนไลน์เพื่อโหลดอีกครั้ง หรือเลือกเสียง TTS");
  try {
    const bytes = Uint8Array.from(atob(recordings[id]), (c) => c.charCodeAt(0));
    url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
    player.src = url;
    player.preservesPitch = true;
    player.defaultPlaybackRate = rate;
    player.playbackRate = rate;
    await player.play();
  } catch {
    if (requested === sequence) notify("เล่นเสียงไม่ได้ ลองแตะโค้ชอีกครั้งเมื่อเปิดหน้าจอ");
  }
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
