"""Live link with a stand-in for cloud.js. No Google account or network is used."""
from pathlib import Path
from helpers import known
from playwright.sync_api import sync_playwright,expect
import json,os
base=os.getenv("LAB_URL","http://127.0.0.1:5127/athlete-lab/")
assert base=="http://127.0.0.1:5127/athlete-lab/"
out=Path(".local/runs");out.mkdir(parents=True,exist_ok=True)
fake="""
let on;window.sent=[];window.left=[];
export function connect(h){on=h;window.phone=(part,v)=>h.data(part,v);h.user(localStorage.getItem('fake'))}
export async function signIn(){localStorage.setItem('fake','test@example.com');on.user('test@example.com')}
export async function send(part,v){window.sent.push([part,v])}
export async function leave(wipe){window.left.push(wipe);localStorage.removeItem('fake');on.user(null)}
"""
def run(engine,width):
 b=engine.launch(headless=True);c=b.new_context(locale="th-TH", viewport=dict(width=width,height=844 if width==390 else 960),service_workers="block",reduced_motion="reduce")
 p=c.new_page();p.set_default_timeout(8000);issues=[]
 p.on("pageerror",lambda e:issues.append(str(e)))
 loads=[]
 def serve(r):loads.append(1);r.fulfill(body=fake,content_type="text/javascript")
 p.route("**/cloud.js",serve)
 click=lambda k:p.locator(f'[data-do="{k}"]:visible').first.click()
 beat=lambda **x:p.evaluate("x=>{const n=Date.now();phone('phone',{bpm:91,measured:n-(x.age||0),phase:'running',sets:0,start:n-60000,at:n,...x.more})}",x)
 last=lambda part:p.evaluate("k=>sent.filter(x=>x[0]===k).at(-1)?.[1]",part)
 def until(js):  # The page's own policy blocks wait_for_function.
  for _ in range(40):
   if p.evaluate(js):return
   p.wait_for_timeout(200)
  raise AssertionError(js)
 known(p); p.goto(base,wait_until="networkidle",timeout=90000)
 assert not loads,"loaded before the user asked"
 click("day:0");click("start");click("begin");click("ready")
 click("sync");expect(p.locator("dialog")).to_contain_text("เขียนทับ");click("syncIn")
 expect(p.locator("#syncState")).to_contain_text("test@example.com");click("close")
 live=p.locator("main [data-live]")
 expect(live).to_contain_text("กดเริ่มฝึกในแอป iPhone")
 beat();expect(live).to_contain_text("91");expect(live).to_contain_text("สด")
 p.screenshot(path=out/f"{engine.name}-{width}-live.png")
 beat(age=70000);expect(live).to_contain_text("ไม่มีสัญญาณ");expect(live).not_to_contain_text("91")
 beat()
 until("sent.some(x=>x[0]==='mac'&&x[1].state==='set')")
 assert set(last("mac"))=={"name","reps","set","sets","state","at"},last("mac")
 # The camera panel shows the pulse and sends the count.
 scan=p.locator('main [data-do^="scan:"]')
 if scan.count():
  scan.first.click();expect(p.locator("dialog [data-live]")).to_contain_text("91")
  click("repUp");click("repUp");until("sent.some(x=>x[0]==='mac'&&x[1].reps===2)");click("close")
 # A saved set starts the same rest on the phone.
 p.locator("#reps").fill("10");p.locator("#kg").fill("0" if p.locator("#formOK").count()==0 else "10");p.locator("#rir").fill("2")
 p.locator("#setForm button.primary").click();expect(p.locator("h1")).to_have_text("Rest")
 until("sent.some(x=>x[0]==='rest')");first=last("rest")
 assert first["by"]=="mac" and 40000<first["end"]-first["at"]<200000,first
 n=p.evaluate("sent.filter(x=>x[0]==='rest').length")
 # The phone adds rest, then skips it. Neither comes back as an echo.
 p.evaluate("end=>phone('rest',{end,by:'phone',at:Date.now()})",first["end"]+30000)
 p.wait_for_timeout(1500)
 left=p.locator("#partTime").inner_text();secs=int(left[:2])*60+int(left[3:])
 want=(first["end"]+30000-p.evaluate("Date.now()"))/1000
 assert abs(secs-want)<2,(left,want)
 p.evaluate("phone('rest',{end:0,by:'phone',at:Date.now()})");expect(p.locator("h1")).not_to_have_text("Rest")
 p.wait_for_timeout(1500);assert p.evaluate("sent.filter(x=>x[0]==='rest').length")==n,"echo"
 # Reload keeps the link. Leaving clears it.
 click("nav:1");p.reload(wait_until="networkidle");click("nav:0");beat();expect(live).to_contain_text("91")
 assert p.evaluate("document.querySelector('#scroll').scrollWidth<=innerWidth")
 click("profile");click("sync");click("syncWipe");expect(p.locator("#syncState")).to_contain_text("เข้าสู่ระบบด้วย Google")
 assert p.evaluate("left")==[True] and p.evaluate("localStorage.getItem('athlete-lab-sync')") is None
 assert not issues,issues
 b.close();print("PASS",engine.name,width)
with sync_playwright() as pw:
 run(pw.chromium,390);run(pw.chromium,1280);run(pw.webkit,390)
