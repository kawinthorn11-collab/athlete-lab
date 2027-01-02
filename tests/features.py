"""Exercise the expanded app in clean WebKit and Chromium contexts, no private fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from helpers import TH, keep_camera, known
from datetime import datetime,timezone,timedelta
import os,json,re
base=os.getenv("LAB_URL","http://127.0.0.1:5127/athlete-lab/")
assert base in ("http://127.0.0.1:5127/athlete-lab/","https://kawinthorn11-collab.github.io/athlete-lab/")
out=Path(".local/runs")
out.mkdir(parents=True,exist_ok=True)

def run(engine,width):
 print(engine.name,width,flush=True)
 b=engine.launch(headless=True)
 mobile=width==390
 c=b.new_context(viewport=dict(width=width,height=844 if mobile else 960),has_touch=mobile,is_mobile=mobile,timezone_id="Asia/Bangkok",locale="th-TH",reduced_motion='reduce')
 p=c.new_page()
 p.set_default_timeout(8000)
 errors=[];issues=[]
 p.on("pageerror",lambda e:errors.append(str(e)[:200]))
 def console(m):
   if m.type!="error":return
   if m.text.strip()=="INFO: Created TensorFlow Lite XNNPACK delegate for CPU.":return
   errors.append(m.text[:170])
 p.on("console",console)
 c.on("request",lambda r:errors.append([r.method,r.url.split("?")[0][:100]]) if r.url.startswith("http") and (r.method!="GET" or not r.url.startswith(base) or "?" in r.url) else None)
 p.on("response",lambda r:errors.append(r.status) if r.status>=400 else None)
 if engine.name=="chromium":p.add_init_script(path="node_modules/axe-core/axe.min.js")
 get=p.locator
 def click(action):
   modal="dialog[open] " if get('dialog[open]').count() else ""
   get(modal+'[data-do="'+action+'"]').first.click()
 def submit(form):
   get('#'+form+' button:not([type=button])').click()
   expect(get('dialog[open]')).to_have_count(0)
 def fill(field,value):get("#"+field).fill(str(value))
 def see(selector,txt):expect(get(selector).first).to_contain_text(txt)
 def snap(name):
   p.evaluate("document.fonts.ready.then(()=>true)")
   p.screenshot(path=out/f"{engine.name}-{width}-{name}.png",animations="disabled")
   bad=p.evaluate("""()=>Array.from(document.querySelectorAll('#scroll,main,dialog[open],nav,button,summary,.modalbody')).filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>[el.nodeName,el.innerText.slice(0,22),el.scrollWidth-el.clientWidth])""")
   if bad:issues.append([name,bad])
   if engine.name=="chromium":
     axe=p.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(x=>x.target)])""")
     if axe:issues.append([name,axe])
   assert get("#danger").inner_text()==""
 try:
   known(p); p.goto(base + TH,wait_until="networkidle",timeout=90000)
   expect(get(".connection")).to_contain_text("ออฟไลน์ได้",timeout=90000)
   if engine.name=="chromium":keep_camera(p);c.set_offline(True);p.reload()
   click("day:0")
   click("nav:2");click("scan");get("#scanChoice").select_option("air")
   click("repUp");click("repUp");click("repDown")
   expect(get("#repCount")).to_have_text("1")
   click("zeroReps");expect(get("#repCount")).to_have_text("0")
   expect(get("#scanChoice option")).to_have_count(24)
   get("#scanChoice").select_option('hinge')
   snap('scanner')
   click("close");click("nav:0");click("place:home");click("nav:2")
   expect(get(".catalog .move")).to_have_count(84)
   expect(get(".categoryList button")).to_have_count(11)
   click("filter:scan");expect(get(".catalog .move")).to_have_count(24)
   click("filter:bar");expect(get(".catalog .move")).to_have_count(4)
   fill("find","romaNian");expect(get(".catalog .move:visible")).to_have_count(1)
   fill('find','ก้น');expect(get(".catalog .move:visible").first).to_be_visible()
   click("filter:all");fill("find","nonexistent");expect(get("#emptySearch")).to_be_visible()
   fill("find","");click("image:sport");click("tryPhoto:squat")
   expect(get('#matches [data-do="showRef:squat"]')).to_be_visible(timeout=30000)
   snap('form-match')
   get('#matches [data-do="showRef:squat"]').click()
   see("dialog","AI Form Guide");expect(get(".refStrip button")).to_have_count(6)
   snap('form-guide')
   click("close");click("nav:3")
   click("image:food")
   get("#matchFile").set_input_files(dict(name="blank.png",mimeType="image/png",buffer=b'not a real image'))
   see("#reading","เปิดรูปไม่ได้")
   get("#matchFile").set_input_files("assets/photos/rest.webp")
   expect(get("#reading")).to_contain_text("ไม่มีเมนู",timeout=20000)
   expect(get("#matches button")).to_have_count(0)
   get("#matchFile").set_input_files("assets/photos/basil.webp")
   expect(get('#matches [data-do="portion:7"]')).to_be_visible(timeout=20000)
   snap('meal-match')
   get('#matches [data-do="portion:7"]').click()
   click("amount:0.5")
   get("#portionForm summary").click()
   fill("extraRice",100);fill("extraOil",1);fill("extraEgg",1)
   see("#estimate","490–595 kcal");see("#estimate","29.4")
   snap('meal-estimate')
   submit("portionForm");see("main","490–595")
   print('on-device exercise & meal, rejected nonfood, portions PASS',flush=True)
   click("aim:bulk");click("bulk")
   expect(get("#aimChoice")).to_have_value("bulk");get("#bulkForm summary").first.click()
   snap('bulk')
   expect(get("#planBase")).to_have_value("")
   fill("planBase",2500)
   get("#bulkForm button.primary").click();see("#msg","ผู้ใหญ่")
   get("#isAdult").check()
   get("#delta").select_option("10");see("#bulkEstimate","2,750")
   submit("bulkForm");see(".fuelBoard","2,750")
   click("menu:0")
   click("boostHalf:0");see("main","จาก 2 มื้อ")
   click("labelMeal");fill('labelKcal',200);fill('labelProtein',100)
   get('#labelForm button').click();see('#msg','ตรวจหน่วย')
   fill('labelProtein',10);submit('labelForm')
   see("main","จาก 3 มื้อ");see("main","910–1038 kcal")
   click("completeDay");see(".bulkReview","1/14")
   click("weigh");fill("weighKg","70.55");submit("weighForm")
   see(".bulkReview","70.55");click("uneat:1");see(".bulkReview","0/14")
   p.reload();click("nav:3");see(".fuelBoard","2,750");see("main","จาก 2 มื้อ")
   click("aim:keep");see(".fuelBoard","2,500")
   expect(get(".extraDish")).to_have_count(0)
   click("aim:bulk");see(".fuelBoard","2,750");expect(get(".extraDish").first).to_be_visible()
   print("bulk goal, portions, extras, label, weigh-in and reload PASS",flush=True)
   click("nav:2");click("move:barRdl");click("solo:barRdl");click("begin:barRdl");click("ready")
   click("loadSettings");fill("barMass",10);fill("plateStep","1.25");fill("dumbStep","0.5")
   submit("loadForm")
   fill('kg',9);see("#weightDetail","ต่ำกว่า")
   assert not get('#kg').evaluate('e=>e.checkValidity()')
   fill('kg',20);click('step:kg:1');see("#weightDetail","ข้างละ 6.25")
   expect(get("#kg")).to_have_value("22.5")
   click("scan:barRdl");expect(get("#autoSave")).to_be_visible()
   for i in range(3):click('repUp')
   click("applyReps");expect(get("#reps")).to_have_value("3")
   fill('rir',3);expect(get("#flag")).not_to_be_checked()
   click("nav:4");click("manual");fill("bpm",115);submit("manualForm")
   click("nav:0");expect(get("#reps")).to_have_value("3")
   get("[form=setForm]").click();expect(get('h1')).to_have_text("Rest")
   p.reload();expect(get('h1')).to_have_text("Rest")
   click("finish");click("complete");see("main","Session recap")
   see(".sampleSummary","115 BPM")
   get('.sampleSummary summary').click();see(".pulsePair","manual")
   see(".logged","ข้างละ 6.25")
   click("nav:4");click("csv")
   now=datetime.now(timezone.utc)-timedelta(days=3)
   rows=["time,bpm"]+[(now+timedelta(seconds=i)).isoformat(timespec='seconds')+","+str(110+i) for i in range(3)]
   get("#csvFile").set_input_files(dict(name="session.csv",mimeType="text/csv",buffer="\n".join(rows).encode()))
   click("importHR");see("main","imported");see(".sampleSummary","1 ค่า")
   click("profile");click("data")
   with p.expect_download() as f:click("export")
   data=json.loads(f.value.path().read_text())
   assert len(data['meals'])==2 and not data['photos'] and len(data['pulse'])==4
   session=data['log'][0];s=session['sets'][0]
   assert session['kind']=='Q' and s['reps']==3 and s['kg']==22.5 and s['bar']==10 and s['checked'] and not s['counted'],s
   assert session["start"]<=s["at"]<=session["end"]
   print("solo, plate steps, manual count, manual/import timeline, local export PASS",flush=True)
   assert not issues and not errors,(issues,errors)
   print(engine.name,"PASS responsive, network and console checks",flush=True)
 except Exception:
   print("ISSUES",issues,errors,flush=True)
   p.screenshot(path=out/'features-failed.png')
   raise
 finally:b.close()

if __name__=="__main__":
 with sync_playwright() as pw:
  for e,width in [(pw.webkit,390),(pw.chromium,1440)]:run(e,width)
