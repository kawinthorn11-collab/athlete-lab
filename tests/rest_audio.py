"""Observe real media events. This deliberately runs through a full rest, no seek."""
import asyncio,time,os
from pathlib import Path
from helpers import TH, SEEN
from playwright.async_api import async_playwright,expect

base=os.getenv("LAB_URL","http://127.0.0.1:5127/athlete-lab/")
assert base in ("http://127.0.0.1:5127/athlete-lab/","https://kawinthorn11-collab.github.io/athlete-lab/")
out=Path(".local/runs")
out.mkdir(parents=True,exist_ok=True)
instrument="""window.observed=[];
const oldPlay=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){
 if(this.tagName==="AUDIO" && !this.dataset.watch){
   this.dataset.watch="true";
   this.addEventListener("playing",()=>window.observed.push({id:this.dataset.cue,t:Date.now(),left:document.querySelector('#partTime')?.textContent}));
 }
 return oldPlay.apply(this,arguments)
}"""
async def check(engine,width,week):
 b=await engine.launch(headless=True)
 c=await b.new_context(locale="th-TH", viewport={'width':width,'height':844 if width==390 else 980},is_mobile=width==390,has_touch=width==390)
 p=await c.new_page()
 issues=[]
 p.on('pageerror',lambda e:issues.append(str(e)))
 p.on('console',lambda m:issues.append(m.text[:120]) if m.type=='error' else None)
 c.on('request',lambda r:issues.append(r.url.split('?')[0][:120]) if r.url.startswith('http') and (not r.url.startswith(base) or '?' in r.url or r.method!='GET') else None)
 await p.add_init_script(instrument)
 p.set_default_timeout(10000)
 async def click(act):
    await p.locator('[data-do="'+act+'"]').first.click()
 async def cue(value,timeout=10000):
    await p.wait_for_function("id=>window.observed.some(o=>o.id===id)",arg=value,timeout=timeout)
 await p.add_init_script(SEEN);await p.goto(base + TH,wait_until='networkidle',timeout=90000)
 await expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้",timeout=90000)
 if engine.name=='chromium':await c.set_offline(True)
 await click('nav:1')
 await click('selectWeek:'+str(week))
 await click('planDay:0')
 await click('start')
 await p.locator('#startCoach').check()
 await p.locator('#startAwake').check()
 await click('begin')
 await cue('warm')
 await click('ready')
 await cue('squat')
 for i in [1,2,3]:
    await p.locator("#reps").fill('8')
    await p.locator("#kg").fill('2')
    await p.locator("#rir").fill('3')
    if i==3:await p.evaluate("observed=[]")
    await p.locator('[form=setForm]').click()
    await expect(p.locator('h1')).to_have_text('Rest')
    await cue('rest75' if week==1 else 'rest90')
    if i==2:
      await cue('same')
      await p.evaluate("observed=[]")  # Wait for this skip's own cue, not the one from the set before.
      await click('next')
      await cue('go')
    if i==1:
      await cue('again')
      await click('pause')
      await expect(p.locator('h1')).to_have_text('Paused')
      await click('pause')
      await click('moreRest')
      await cue('plus')
      await click('next')
      await expect(p.locator('h1')).to_have_text('Goblet Squat')
      # Hear the skip cue first, or its late media event lands in the next set's record.
      await cue('go')
 duration=75 if week==1 else 90
 await cue('next_floor')
 print(engine.name,'actual rest',duration,'s started',flush=True)
 await cue('ten',(duration-5)*1000)
 await p.screenshot(path=out/(engine.name+'-countdown.png'))
 await cue('go',15000)
 await cue('floor',18000)
 history=await p.evaluate("observed")
 ids=[x["id"] for x in history]
 print(engine.name,history,flush=True)
 assert ids==['rest'+str(duration),'next_floor','ten','go','next_floor','floor'],ids
 assert history[2]['left']=='00:10'
 assert abs((history[2]['t']-history[0]['t'])/1000-(duration-10))<1
 assert abs((history[3]['t']-history[0]['t'])/1000-duration)<1
 await expect(p.locator('h1')).to_have_text('DB Floor Press')
 await click('finish')
 await click('complete')
 assert not issues,issues
 await b.close()
 print(engine.name,'PASS queued name, pause/resume, +30, once at 10s, transition, form cue',flush=True)
async def main():
 async with async_playwright() as pw:
  await asyncio.gather(check(pw.webkit,390,1),check(pw.chromium,1440,5))
asyncio.run(main())
