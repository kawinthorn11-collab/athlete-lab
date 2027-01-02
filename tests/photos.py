"""Exercise local matching on two independent sheets, never user photos.
Illustrated examples are a smoke test only. They cannot establish accuracy on actual meals.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from helpers import TH, keep_camera, known
import os,re,subprocess
base=os.getenv("LAB_URL","http://127.0.0.1:5127/athlete-lab/")
assert base in ("http://127.0.0.1:5127/athlete-lab/","https://kawinthorn11-collab.github.io/athlete-lab/")
cases=[('unseen-plates',['basil','congee','sandwich','empty plate']),('blind',['shrimp fried rice','chicken rice','milk / banana / egg','wallet'])]
with sync_playwright() as pw:
 for engine in [pw.chromium,pw.webkit]:
  b=engine.launch()
  c=b.new_context(locale="th-TH", viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  p=c.new_page()
  problems=[]
  p.on('pageerror',lambda e:problems.append(str(e)[:120]))
  p.on('console',lambda m:problems.append(m.text[:120]) if m.type=="error" and m.text.strip()!="INFO: Created TensorFlow Lite XNNPACK delegate for CPU." else None)
  c.on('request',lambda r:problems.append(r.method) if r.url.startswith('http') and ('?' in r.url or not r.url.startswith(base) or r.method!="GET") else None)
  known(p); p.goto(base + TH,wait_until="networkidle",timeout=90000)
  expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้",timeout=90000)
  if engine.name=='chromium':keep_camera(p);c.set_offline(True);p.reload()
  p.locator('nav [data-do="nav:3"]').click()
  p.locator('[data-do="image:food"]').click()
  for sheet,names in cases:
   for i,name in enumerate(names):
    image=subprocess.check_output(['ffmpeg','-v','error','-i',str(Path("tests/fixtures")/(sheet+".webp")),'-vf',f'crop=iw/2:ih/2:{i%2}*iw/2:{i//2}*ih/2','-f','image2pipe','-c:v','png','pipe:1'])
    p.locator('#matchFile').set_input_files(dict(name="meal.png",mimeType="image/png",buffer=image))
    expect(p.locator('#reading')).to_have_text(re.compile('ใกล้พอ|คล้าย'), timeout=16000)
    ids=p.locator("#matches button").evaluate_all("els=>els.map(el=>Number(el.dataset.do.split(':')[1]))")
    print(engine.name,name,ids,flush=True)
    if name in ('empty plate','wallet'):assert not ids
    if name in ('shrimp fried rice','chicken rice'):assert ids[0]==(12 if i==0 else 9)
    if name=='basil':assert 7 in ids
    if name=='congee':assert 1 in ids
  p.locator('dialog [data-do="close"]').click()
  expect(p.locator('#selectedImage')).to_have_count(0)
  assert not problems,problems
  print(engine.name,'PASS local model with eight test photos and no outbound requests')
  b.close()
