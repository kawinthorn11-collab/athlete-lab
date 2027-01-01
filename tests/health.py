"""Import a synthetic health file in a throwaway profile. No real health data is read."""
from datetime import date,timedelta
from pathlib import Path
from helpers import known
from playwright.sync_api import sync_playwright,expect
import json,os,time
base=os.getenv("LAB_URL","http://127.0.0.1:5127/athlete-lab/")
assert base in ("http://127.0.0.1:5127/athlete-lab/","https://kawinthorn11-collab.github.io/athlete-lab/")
out=Path(".local/runs");out.mkdir(parents=True,exist_ok=True)
now=int(time.time()*1000)
def metric(value,days=30,skip=()):
 return dict(source="Test <img src=x onerror=alert(1)>",at=now-60000,days=[dict(date=str(date.today()-timedelta(days=i)),value=round(value*(1+(i%5)/20),1)) for i in reversed(range(days)) if i not in skip])
sample=dict(format="athlete-lab-health-1",at=now,
 metrics=dict(rhr=metric(58),hrv=metric(48,skip=(2,3)),resp=metric(14),sleep=metric(6.8,skip=(4,)),steps=metric(6200),energy=metric(420),weight=metric(70,skip=range(0,8))),
 workouts=[dict(start=now-7200000,end=now-3600000,kind="เวท",kcal=210.4,source="Test"),dict(start=now-20*86400000,end=now-20*86400000+1800000,kind="เดิน",source="Test")],
 pulse=[dict(at=now-7000000+i*5000,bpm=100+i) for i in range(4)])
def upload(value,name="athlete-lab-health.json"):return dict(name=name,mimeType="application/json",buffer=value if isinstance(value,bytes) else json.dumps(value).encode())
def run(engine,width):
 b=engine.launch(headless=True)
 c=b.new_context(locale="th-TH", viewport=dict(width=width,height=844 if width==390 else 960),accept_downloads=True,reduced_motion="reduce")
 p=c.new_page();p.set_default_timeout(8000);issues=[]
 p.on("pageerror",lambda e:issues.append(str(e)));p.on("dialog",lambda d:issues.append("script ran"))
 p.on("console",lambda m:issues.append(m.text[:120]) if m.type=="error" else None)
 c.on("request",lambda r:issues.append(r.method+r.url[:100]) if r.url.startswith("http") and (not r.url.startswith(base) or "?" in r.url or r.method!="GET") else None)
 if engine.name=="chromium":p.add_init_script(path="node_modules/axe-core/axe.min.js")
 click=lambda k:p.locator(f'[data-do="{k}"]').first.click()
 health=p.locator("#health")
 known(p); p.goto(base,wait_until="networkidle",timeout=90000)
 click("nav:4");expect(health).to_contain_text("โดยส่งไฟล์จากแอป")
 click("health")
 for bad in [b"<HealthData/>",{**sample,"pulse":[dict(at=now,bpm=999)]},{**sample,"extra":1}]:
  p.locator("#healthFile").set_input_files(upload(bad));expect(p.locator("#msg")).to_contain_text("ไฟล์ไม่ถูกต้อง")
  expect(p.locator('[data-do="saveHealth"]')).to_have_count(0)
 p.locator("#healthFile").set_input_files(upload(sample))
 expect(p.locator("#preview")).to_contain_text("2 Workout · 4 ค่า BPM")
 expect(health).to_contain_text("โดยส่งไฟล์จากแอป")
 click("saveHealth");expect(health.locator("figure")).to_have_count(7)
 expect(health).to_contain_text("ไม่ใช่ค่าสด");expect(health.locator("img")).to_have_count(0)
 expect(health.locator("figure").nth(1).locator("circle")).to_have_count(5)
 expect(health.locator("figure").nth(4)).to_contain_text("จาก 6 วันที่มีข้อมูล")
 expect(health.locator("figure").nth(6)).to_contain_text("ไม่มีค่าใน 7 วันล่าสุด")
 expect(health.locator("summary")).to_contain_text("1 ครั้งใน 7 วัน")
 p.screenshot(path=out/f"{engine.name}-health.png")
 click("healthSpan:30");expect(health.locator("figure").nth(1).locator("circle")).to_have_count(28)
 expect(health.locator("summary")).to_contain_text("2 ครั้งใน 30 วัน")
 assert p.evaluate("document.querySelector('#scroll').scrollWidth<=innerWidth")
 if engine.name=="chromium":
  found=p.evaluate("axe.run('#health',{runOnly:['wcag2a','wcag2aa']}).then(r=>r.violations.map(v=>v.id+v.nodes[0].html.slice(0,90)))");assert not found,found
 p.reload();click("nav:4");expect(health.locator("figure")).to_have_count(7)
 click("health");p.locator("#healthFile").set_input_files(upload(sample));click("saveHealth")
 def saved():
  click("profile");click("data")
  with p.expect_download() as d:click("export")
  click("close");return json.loads(d.value.path().read_text())
 data=saved();assert len(data["pulse"])==4 and len(data["health"]["workouts"])==2 and len(data["health"]["metrics"]["rhr"]["days"])==30 and not data.get("weights")
 assert {x["source"] for x in data["pulse"]}=={"imported"} and data["profile"]["kg"] is None
 click("nav:4");click("health");click("dropHealth");expect(health).to_contain_text("โดยส่งไฟล์จากแอป")
 data=saved();assert "health" not in data and len(data["pulse"])==4
 # Talk test and breathing during rest
 click("nav:0");click("day:0");click("start");click("begin");click("ready")
 for k,v in dict(reps=8,kg=2,rir=3).items():p.locator("#"+k).fill(str(v))
 p.locator("#setForm button").click();expect(p.locator("h1")).to_have_text("Rest")
 expect(p.locator("#breathCue")).to_have_text("หายใจเข้า",timeout=11000);expect(p.locator("#breathCue")).to_have_text("ผ่อนลมออก",timeout=11000)
 seconds=lambda:sum(int(v)*n for v,n in zip(p.locator("#partTime").text_content().split(":"),(60,1)))
 before=seconds();click("restTalk:medium");assert before-3<=seconds()<=before
 before=seconds();click("restTalk:hard");expect(p.locator("#notice")).to_contain_text("พักเพิ่ม 30");p.wait_for_timeout(400);assert before+26<=seconds()<=before+30
 p.screenshot(path=out/f"{engine.name}-rest.png",full_page=True)
 assert p.evaluate("document.querySelector('#scroll').scrollWidth<=innerWidth")
 assert not issues,issues
 print(engine.name,"PASS health import, rejects, escaping, 7/30 days, repeat, delete, talk test, no uploads",flush=True)
 b.close()
if __name__=="__main__":
 with sync_playwright() as pw:
  for e,width in [(pw.webkit,390),(pw.chromium,1440)]:run(e,width)
