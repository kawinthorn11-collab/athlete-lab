"""Draws the camera's own lines on the squat photo for the welcome page. Run after a build: .venv/bin/python scripts/welcome.py"""
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).parent.parent
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    Path(tmp, "index.html").write_text("<!doctype html><title>x</title>")
    for name in ("docs", "src", "assets"): Path(tmp, name).symlink_to(root / name)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=tmp))
    Thread(target=server.serve_forever, daemon=True).start()
    page = pw.chromium.launch().new_page()
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    data = page.evaluate("""async()=>{
      const {PoseLandmarker:P,FilesetResolver:F}=await import('/docs/vision/vision.js'),{skeleton}=await import('/src/camera.js');
      const model=await P.createFromOptions(await F.forVisionTasks('/docs/vision'),{baseOptions:{modelAssetPath:'/docs/vision/pose.task'},runningMode:'IMAGE',numPoses:1});
      const photo=new Image();photo.src='/assets/photos/squat.webp';await photo.decode();
      const canvas=Object.assign(document.createElement('canvas'),{width:photo.width,height:photo.height}),ctx=canvas.getContext('2d');
      const pose=model.detect(photo).landmarks[0];
      if(!pose)throw Error('No person found');
      ctx.drawImage(photo,0,0);skeleton(ctx,pose,canvas.width,canvas.height,5);
      return canvas.toDataURL('image/png').split(',')[1]}""")
    Path(tmp, "a.png").write_bytes(base64.b64decode(data))
    run(["ffmpeg", "-v", "error", "-y", "-i", f"{tmp}/a.png", "-c:v", "libwebp", "-quality", "80", str(root / "assets/welcome.webp")], check=True)
