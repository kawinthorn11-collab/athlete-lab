import {analyze,makeCounter,makeHips,missing,scanGuide,tracks} from "./pose.js";
import {trackMotion} from "./form.js";
import {hasCamera} from "./pack.js";
const bones=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[28,30],[30,32]];
export function skeleton(ctx,pose,width,height,size=Math.max(4,width/150)){
 const at=p=>[p.x*width,p.y*height];
 // Uncertain parts stay visible but faint. Below .2 the model is guessing.
 const show=(...ps)=>{const sure=Math.min(...ps.map(p=>p.visibility??0));ctx.globalAlpha=sure>=.5?1:.4;return sure>=.2};
 ctx.lineCap="round";ctx.lineWidth=size;
 for(const [color,extra] of [["#080808",4],["#f5f5eb",0]]){
   ctx.strokeStyle=color;ctx.lineWidth=size+extra;
   for(const [a,b] of bones)if(show(pose[a],pose[b])){
     ctx.beginPath();ctx.moveTo(...at(pose[a]));ctx.lineTo(...at(pose[b]));ctx.stroke();
   }
 }
 ctx.fillStyle="#bffa4b";
 for(const i of new Set([0,...bones.flat()]))if(show(pose[i])){
   ctx.beginPath();ctx.arc(...at(pose[i]),size*1.3,0,Math.PI*2);ctx.fill();
 }
 ctx.globalAlpha=1;
}
let generation = 0,
  frame,
  stream,
  model;
const $ = (s) => document.querySelector(s);
export function knee(landmarks, width, height) {
  const sides = [
    [23, 25, 27],
    [24, 26, 28],
  ].map((side) => side.map((i) => landmarks[i]));
  const quality = (points) =>
    Math.min(...points.map((p) => p?.visibility ?? 0));
  const best = sides.sort((a, b) => quality(b) - quality(a))[0];
  if (
    quality(best) < 0.65 ||
    best.some((p) => p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1)
  )
    return null;
  const [a, b, c] = best.map((p) => [width * p.x, height * p.y]);
  const u = [a[0] - b[0], a[1] - b[1]],
    v = [c[0] - b[0], c[1] - b[1]];
  const mag = Math.hypot(...u) * Math.hypot(...v);
  if (mag < 100) return null;
  const cos = (u[0] * v[0] + u[1] * v[1]) / mag;
  return {
    points: [a, b, c],
    angle: Math.round(
      (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI,
    ),
  };
}
export function stopCamera(message = "ปิดกล้องแล้ว") {
  generation++;
  cancelAnimationFrame(frame);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  model?.close();
  model = null;
  const video = $(".camera video");
  if (video) {
    video.srcObject = null;
    $(".camera").hidden = true;
    const c = $(".camera canvas");
    c.width = 1;
    c.height = 1;
  }
  const button = $("#camButton");
  if (button) {
    button.textContent = "เปิดกล้องในเครื่อง";
    button.dataset.do = "camera";
    button.disabled = false;
    $("#angle").textContent = message;
  }
}
export async function startCamera(id="air",onEvent=()=>{}) {
  if(!tracks[id])return;
  const counter=makeCounter(),motion=trackMotion(id),hips=makeHips(id);
  let lostAt=0,prompted=false,lastWarning=-10000;
  const current = ++generation,
    video = $(".camera video"),
    canvas = $(".camera canvas"),
    button = $("#camButton"),
    out = $("#angle");
  if (
    !navigator.mediaDevices?.getUserMedia ||
    !window.WebAssembly ||
    !window.isSecureContext
  )
    return stopCamera("ไม่รองรับกล้อง ใช้รายการตรวจด้วยตัวเองด้านล่าง");
  button.textContent = "หยุดกล้อง";
  button.dataset.do = "cameraOff";
  out.textContent = "กำลังรอสิทธิ์กล้อง";
  try {
    const input = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
    });
    if (current !== generation) {
      input.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = input;
    for(const track of input.getVideoTracks())track.addEventListener("ended",()=>{
      if(current===generation)stopCamera("กล้องหยุดทำงาน นับเองได้");
    });
    video.srcObject = input;
    $(".camera").hidden = false;
    await video.play();
    if (current !== generation) return;
    const kept = await hasCamera();
    if (current !== generation) return;
    out.textContent = kept ? "กำลังเปิดโมเดลในเครื่อง…" : "กำลังโหลดกล้องครั้งแรก ราว 20 MB ครั้งต่อไปเปิดได้ทันที…";
    const { PoseLandmarker, FilesetResolver } =
      await import("./vision/vision.js");
    const files = await FilesetResolver.forVisionTasks(
      new URL("./vision", document.baseURI).href,
    );
    if (current !== generation) return;
    const detector = await PoseLandmarker.createFromOptions(files, {
      baseOptions: {
        modelAssetPath: new URL("./vision/pose.task", document.baseURI).href,
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      numPoses: 1,
    });
    if (current !== generation) {
      detector.close();
      return;
    }
    model = detector;
    const ctx = canvas.getContext("2d");
    let last = 0, videoAt=-1;
    function loop(time) {
      if (current !== generation) return;
      try {
        if (time - last > 30 && video.readyState >= 2 && video.currentTime!==videoAt) {
          last = time;videoAt=video.currentTime;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          // Show the very picture the model reads. Lines drawn over the running video trail behind the body.
          ctx.drawImage(video,0,0,canvas.width,canvas.height);
          const pose = model.detectForVideo(canvas, time).landmarks[0];
          const byHips=hips(pose,canvas.width,canvas.height,time);
          // One way of reading per rep. Seen from the front, the knee angle says little.
          const legs=counter.side===2||(counter.side===null&&byHips?.front)?null:analyze(id,pose,canvas.width,canvas.height,counter.side);
          const info=legs||(counter.side===null||counter.side===2?byHips:null);
          const event=counter.update(info,time);
          if(info?.hip)delete event.cycle; // An estimate from the hips is not saved as a knee angle.
          onEvent({live:motion(info,time,event.rep)});
          if(current!==generation)return;
          if(pose)skeleton(ctx,pose,canvas.width,canvas.height);
          if (!info) {
            const gone=pose?missing(id,pose):[];
            out.textContent = !pose?"ยังไม่เห็นตัวคน · ถอยออกหรือเปิดไฟเพิ่ม":gone.length?"ยังไม่เห็น"+gone.join(" ")+" · ถอยออกหรือปรับกล้อง":"ขยับให้เห็นชัดอีกครั้ง";
            if(!lostAt)lostAt=time;
            if(time-lostAt>4500&&!prompted){prompted=true;onEvent({cue:"outside"})}
          }
          else {
            lostAt=0;prompted=false;
            ctx.lineWidth = Math.max(7,canvas.width/90);
            ctx.lineCap="round";
            for(const path of [info.extra,info.points]){
              ctx.beginPath();
              ctx.strokeStyle=path===info.extra?"#efefe6":info.error?"#ffb879":"#bffa4b";
              ctx.fillStyle = ctx.strokeStyle;
              for (const p of path) ctx.lineTo(...p);
              ctx.stroke();
              for (const p of path) {
                ctx.beginPath();
                ctx.arc(...p, 6, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            if(!info.hip){const [jx,jy]=info.points[1];
            ctx.font="700 24px system-ui";ctx.lineWidth=5;ctx.strokeStyle="#080808";ctx.fillStyle="#fff";
            ctx.strokeText(info.angle+"°",jx+14,jy-12);ctx.fillText(info.angle+"°",jx+14,jy-12);}
            const guide=scanGuide[tracks[id]];
            out.textContent=(info.hip?"จับจากสะโพก · ":"มุม"+guide[0]+"โดยประมาณ "+info.angle+"° · ")+(event.status||guide[2+counter.phase]);
            if(event.rep||event.cue)onEvent(event);
            if(info.error&&time-lastWarning>8000){lastWarning=time;onEvent({cue:"pause"})}
          }
          if (current!==generation)return;
        }
        frame = requestAnimationFrame(loop);
      } catch {
        stopCamera("ตรวจจับไม่ได้ ใช้รายการตรวจด้วยตัวเอง");
      }
    }
    frame = requestAnimationFrame(loop);
  } catch {
    if (current === generation)
      stopCamera(navigator.onLine || (await hasCamera()) ? "เปิดกล้องหรือโมเดลไม่ได้ ใช้รายการตรวจด้วยตัวเองด้านล่าง" : "ต้องต่อเน็ตหนึ่งครั้งเพื่อโหลดกล้อง ระหว่างนี้กด + หรือ − เพื่อนับเอง");
  }
}
