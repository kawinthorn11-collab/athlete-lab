"""Real model, no feet in the picture: a side squat cut off at the knees and a person facing the camera."""
from pathlib import Path
from helpers import TH, known
from playwright.sync_api import sync_playwright,expect
import tempfile,subprocess,os
base=os.getenv("LAB_URL","http://127.0.0.1:5127/athlete-lab/")
assert base=="http://127.0.0.1:5127/athlete-lab/"
out=Path(".local/runs");out.mkdir(parents=True,exist_ok=True)
def still(src,filters):
 return subprocess.check_output(["ffmpeg","-v","error","-i",src,"-vf",filters+",format=yuv420p","-frames:v","1","-f","rawvideo","pipe:1"])
# The study sheet has four squat positions. Keep the top 72% of each.
side=[still("tests/fixtures/squat-study.webp",f"crop=iw/2:ih/2:{n%2}*iw/2:{n//2}*ih/2,crop=iw:ih*0.72:0:0,scale=-2:480,crop='min(iw,640)':480,pad=640:480:(ow-iw)/2:0:gray") for n in range(4)]
# The front view is one standing picture that sinks, which is what the hips do in a front squat.
front=[still("tests/fixtures/upper-study.webp",f"crop=iw/3:ih/3:0:ih/3,scale=600:600,pad=640:900:20:{y}:gray,crop=640:480:0:0") for y in (0,20,40,60,80)]
def run(pw,name,stages,plan,want):
 with tempfile.TemporaryDirectory() as folder:
  video=Path(folder)/"v.y4m"
  with video.open("wb") as y:
   y.write(b"YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\n")
   for i,n in plan:y.write((b"FRAME\n"+stages[i])*n)
  b=pw.chromium.launch(headless=True,args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture="+str(video)])
  p=b.new_page(locale="th-TH", viewport=dict(width=1280,height=860));errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  known(p); p.goto(base + TH,wait_until="networkidle",timeout=90000)
  p.locator('nav [data-do="nav:2"]').click();p.locator('[data-do="scan"]').click()
  p.locator("#scanChoice").select_option("air");p.locator('[data-do="camera"]').click()
  expect(p.locator("video")).to_be_visible(timeout=20000)
  end=sum(n for _,n in plan)/10-1;seen=[];shot=False
  for _ in range(200):
   t=p.locator("#angle").text_content()
   if not seen or seen[-1]!=t:seen.append(t)
   if not shot and "°" in t+"°" and p.locator("#repCount").text_content()=="1":p.screenshot(path=out/f"hips-{name}.png");shot=True
   if p.evaluate("document.querySelector('video').currentTime")>=end:break
   p.wait_for_timeout(100)
  count=p.locator("#repCount").text_content()
  print(name,"count",count,p.locator("#scanTiming").text_content(),seen[:14],flush=True)
  b.close();assert not errors,errors
  return count==str(want)
def follows(pw):
 """A person slides sideways. The trunk line must stay on the same spot of the body."""
 xs=list(range(0,200,8))+[200]*5+list(range(200,0,-8))+[0]*5
 frames=[still("tests/fixtures/upper-study.webp",f"crop=iw/3:ih/3:0:ih/3,scale=440:440,pad=640:480:{x}:20:gray") for x in xs]
 with tempfile.TemporaryDirectory() as folder:
  video=Path(folder)/"v.y4m"
  with video.open("wb") as y:
   y.write(b"YUV4MPEG2 W640 H480 F30:1 Ip A1:1 C420jpeg\n")
   for f in frames:y.write(b"FRAME\n"+f)
  b=pw.chromium.launch(headless=True,args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture="+str(video)])
  p=b.new_page(locale="th-TH", viewport=dict(width=1280,height=860));known(p); p.goto(base + TH,wait_until="networkidle",timeout=90000)
  p.locator('nav [data-do="nav:2"]').click();p.locator('[data-do="scan"]').click()
  p.locator("#scanChoice").select_option("air");p.locator('[data-do="camera"]').click()
  expect(p.locator("#angle")).to_contain_text("จับจากสะโพก",timeout=20000)
  got=[]
  for _ in range(25):
   p.wait_for_timeout(130)
   got.append(p.evaluate("""()=>{const c=document.querySelector('.camera canvas'),g=c.getContext('2d');
    const top=g.getImageData(0,30,c.width,1).data,row=g.getImageData(0,185,c.width,1).data,line=[];let edge=-1;
    for(let x=0;x<c.width;x++){if(edge<0&&top[x*4]>160&&top[x*4+2]>160)edge=x;
     if(Math.abs(row[x*4]-191)<4&&Math.abs(row[x*4+1]-250)<4&&Math.abs(row[x*4+2]-75)<4)line.push(x)}
    return [edge,line.length?line.reduce((a,b)=>a+b)/line.length:null]}"""))
  b.close()
 got=[(e,x) for e,x in got if e>=0 and x is not None];gaps=[x-e for e,x in got]
 print("follows",len(got),"samples, body moved",max(e for e,_ in got)-min(e for e,_ in got),"px, line drift",round(max(gaps)-min(gaps),1),"px",flush=True)
 return len(got)>12 and max(e for e,_ in got)-min(e for e,_ in got)>90 and max(gaps)-min(gaps)<25
with sync_playwright() as pw:
 d=follows(pw)
 a=run(pw,"cut",side,[(0,30),(1,5),(2,5),(3,10),(2,5),(1,5),(0,20),(1,5),(2,5),(3,10),(2,5),(1,5),(0,40)],2)
 c=run(pw,"front",front,[(0,30)]+[(i,2) for i in (1,2,3)]+[(4,8)]+[(i,2) for i in (3,2,1)]+[(0,14)]+[(i,2) for i in (1,2,3)]+[(4,8)]+[(i,2) for i in (3,2,1)]+[(0,40)],2)
 assert a and c and d
