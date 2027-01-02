"""Run the real offline WASM model against a four-position illustrated squat.
The optional --study argument must refer to the synthetic test sheet.
No hardware camera, API key, or network upload is used.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from helpers import TH, keep_camera, known
import tempfile,subprocess,os,json,argparse
base=os.getenv("LAB_URL","http://127.0.0.1:5127/athlete-lab/")
assert base in ("http://127.0.0.1:5127/athlete-lab/","https://kawinthorn11-collab.github.io/athlete-lab/")
out=Path(".local/runs")
out.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument("--study",default="tests/fixtures/squat-study.webp")
args=parser.parse_args()
with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
 video=Path(folder)/"squat.y4m"
 stages=[]
 for frame in range(4):
    stages.append(subprocess.check_output(["ffmpeg","-v","error","-i",args.study,"-vf",f"crop=iw/2:ih/2:{frame%2}*iw/2:{frame//2}*ih/2,scale=480:480,pad=640:480:80:0:gray,format=yuv420p","-frames:v","1","-f","rawvideo","pipe:1"]))
 with video.open("wb") as y:
    y.write(b"YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\n")
    for i,n in [(0,28),(1,5),(2,5),(3,12),(2,5),(1,5),(0,16),(1,5),(2,5),(3,12),(2,5),(1,5),(0,32)]:
      y.write((b"FRAME\n"+stages[i])*n)
 b=pw.chromium.launch(headless=True,args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture="+str(video)])
 c=b.new_context(locale="th-TH", viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
 p=c.new_page()
 errors=[]
 requests=[]
 c.on("request",lambda r:requests.append(r.url.split("?")[0][:140]) if r.url.startswith("http") and (not r.url.startswith(base) or "?" in r.url or r.method!="GET") else None)
 p.on("pageerror",lambda e:errors.append(str(e)))
 def console(m):
    if m.type!='error': return
    # The native TFLite module writes startup information on stderr.
    if m.text.strip()=='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.':
       print("MediaPipe startup on stderr:",m.text)
    else: errors.append(m.text[:160])
 p.on("console",console)
 p.add_init_script("""window.confirmTones=0;
 const original=OscillatorNode.prototype.start;
 OscillatorNode.prototype.start=function(){window.confirmTones++;return original.apply(this,arguments)}""")
 known(p); p.goto(base + TH,wait_until="networkidle",timeout=90000)
 expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้",timeout=90000)
 keep_camera(p)
 c.set_offline(True)
 p.reload()
 def click(key):
    p.locator(f'[data-do="{key}"]').first.click()
 click("day:0");click("start");p.locator("#startCoach").check();click("begin");click("ready")
 click("scan:squat")
 p.locator("#scanKg").fill("");expect(p.locator("#autoSave")).to_be_disabled()
 p.locator("#scanKg").fill("2.5")
 expect(p.locator("#kg")).to_have_value("2.5")
 expect(p.locator("#autoSave")).to_be_enabled()
 expect(p.locator("#repTone")).to_be_checked()
 p.locator("#scanTarget").fill("2")
 p.locator("#autoSave").check()
 click("camera")
 expect(p.locator('video')).to_be_visible(timeout=12000)
 p.evaluate("window.testVideo=document.querySelector('video').srcObject.getVideoTracks()[0]")
 prev=''
 for _ in range(100):
    p.wait_for_timeout(180)
    text=p.evaluate("document.querySelector('#angle')?.textContent||''")
    if not text:break
    line=p.locator('#repCount').text_content(timeout=800) if p.locator('#repCount').count() else "done"
    if text!=prev:
      print(line,text,flush=True);prev=text
    if line=="1" and '°' in text and not globals().get('shot'):
      p.screenshot(path=out/'chromium-scan.png')
      shot=True
 expect(p.locator("h1")).to_have_text("Rest",timeout=2000)
 assert p.evaluate("window.confirmTones") == 2
 expect(p.locator("main")).to_contain_text("2 รอบ")
 expect(p.locator("main .review li")).not_to_have_count(0)
 expect(p.locator(".credit")).to_contain_text("© 2027 Athlete Lab")
 assert p.evaluate("window.testVideo.readyState==='ended'")
 expect(p.locator('[data-do="editSet:0"]')).to_contain_text("2 ครั้ง")
 click("editSet:0")
 expect(p.locator("#fixRir")).to_have_value("")
 p.locator("#fixReps").fill("3");p.locator("#fixRir").fill("2")
 p.locator("#editSet button").click()
 expect(p.locator("dialog")).not_to_be_visible()
 expect(p.locator('[data-do="editSet:0"]')).to_contain_text("3 ครั้ง")
 p.reload()
 expect(p.locator('[data-do="editSet:0"]')).to_contain_text("3 ครั้ง")
 click("finish");click("complete");click("profile");click("data")
 with p.expect_download() as d:click("export")
 data=json.loads(d.value.path().read_text())
 assert not data["photos"] and len(data["log"][0]["sets"])==1
 first=data["log"][0]["sets"][0]
 assert first["counted"] and first["reps"]==3 and first["rir"]==2 and first["kg"]==2.5
 assert first["form"]["cycles"]==2 and first["form"]["seconds"]>1.89 and first["form"]["minAngle"]<first["form"]["maxAngle"]
 assert set(first["form"])=={"cycles","minAngle","maxAngle","seconds"}
 assert not requests and not errors,(requests,errors)
 print("PASS offline MediaPipe model, two real inferred squat cycles from staged test images, auto-rest, stream stop, count override, RIR and history, no uploads")
 b.close()
