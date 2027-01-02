"""Drive camera inference with synthetic staged poses on a virtual device."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from helpers import TH, keep_camera, known
import tempfile,subprocess,os
base=os.getenv("LAB_URL","http://127.0.0.1:5127/athlete-lab/")
assert base in ("http://127.0.0.1:5127/athlete-lab/","https://kawinthorn11-collab.github.io/athlete-lab/")
src=Path("tests/fixtures/upper-study.webp")
def run(index,move):
 video=Path(folder)/(move+".y4m")
 stages=[]
 for col in range(3):
    stages.append(subprocess.check_output(["ffmpeg","-v","error","-i",str(src),"-vf",f"crop=iw/3:ih/3:{col}*iw/3:{index}*ih/3,scale=440:440,pad=640:480:100:20:gray,format=yuv420p","-frames:v","1","-f","rawvideo","pipe:1"]))
 with video.open("wb") as y:
    y.write(b"YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\n")
    for i,n in [(0,28),(1,8),(2,14),(1,8),(0,46)]:
      y.write((b"FRAME\n"+stages[i])*n)
 b=pw.chromium.launch(headless=True,args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture="+str(video)])
 c=b.new_context(locale="th-TH", viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
 p=c.new_page()
 errors=[]
 c.on("request",lambda r:errors.append(r.method) if r.url.startswith("http") and (not r.url.startswith(base) or "?" in r.url or r.method!="GET") else None)
 p.on("pageerror",lambda e:errors.append(str(e)[:80]))
 p.on("console",lambda m:errors.append(m.text[:100]) if m.type=='error' and m.text.strip()!='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.' else None)
 known(p); p.goto(base + TH,wait_until="networkidle",timeout=90000)
 expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้",timeout=90000)
 keep_camera(p);c.set_offline(True);p.reload()
 p.locator('nav [data-do="nav:2"]').click()
 p.locator('[data-do="scan"]').click()
 p.locator("#scanChoice").select_option(move)
 p.locator('[data-do="camera"]').click()
 expect(p.locator("video")).to_be_visible()
 p.evaluate("window.started=document.querySelector('video').srcObject.getVideoTracks()[0]")
 p.evaluate("""() => {
  window.states=[];
  const store=()=>document.querySelector("video")&&states.push([Math.round(document.querySelector('video').currentTime*10)/10,document.querySelector('#angle').textContent]);
  new MutationObserver(store).observe(document.querySelector('#angle'),{childList:true})
 }""")
 for n in range(50):
    if p.evaluate("document.querySelector('video').currentTime>=8.2"):break
    p.wait_for_timeout(200)
 count=p.locator('#repCount').text_content()
 print(move,'count',count,p.locator('#scanTiming').text_content(),flush=True)
 if count!='1':
    print(p.evaluate('states.filter((v,i)=>!i||v[1]!==states[i-1][1])'),flush=True)
 p.locator('dialog [data-do="close"]').click()
 assert p.evaluate("window.started.readyState==='ended'")
 assert not errors,errors
 b.close();video.unlink()
 return count=="1"

with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
 results=[run(i,move) for i,move in enumerate(['curlUp','sideRaise','press'])]
 print('staged virtual camera',results,flush=True)
 assert all(results)
