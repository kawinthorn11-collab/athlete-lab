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
  const video = $("video");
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
export async function startCamera() {
  const current = ++generation,
    video = $("video"),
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
    video.srcObject = input;
    $(".camera").hidden = false;
    await video.play();
    if (current !== generation) return;
    out.textContent = "กำลังเปิดโมเดลในเครื่อง…";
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
    let last = 0;
    function loop(time) {
      if (current !== generation) return;
      try {
        if (time - last > 140 && video.readyState >= 2) {
          last = time;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const pose = model.detectForVideo(video, time).landmarks[0];
          const info = pose && knee(pose, canvas.width, canvas.height);
          if (!info) out.textContent = "ยังไม่เห็นขาชัด ปรับแสงหรือถอยออก";
          else {
            ctx.strokeStyle = "#bffa4b";
            ctx.fillStyle = "#bffa4b";
            ctx.lineWidth = 5;
            ctx.beginPath();
            for (const p of info.points) ctx.lineTo(...p);
            ctx.stroke();
            for (const p of info.points) {
              ctx.beginPath();
              ctx.arc(...p, 8, 0, Math.PI * 2);
              ctx.fill();
            }
            out.textContent =
              "มุมเข่าโดยประมาณ " +
              info.angle +
              "° · " +
              (info.angle > 155 ? "ใกล้เหยียด" : "กำลังงอ");
          }
        }
        frame = requestAnimationFrame(loop);
      } catch {
        stopCamera("ตรวจจับไม่ได้ ใช้รายการตรวจด้วยตัวเอง");
      }
    }
    frame = requestAnimationFrame(loop);
  } catch {
    if (current === generation)
      stopCamera("เปิดกล้องหรือโมเดลไม่ได้ ใช้รายการตรวจด้วยตัวเองด้านล่าง");
  }
}
