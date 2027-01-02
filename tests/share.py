"""The workout picture: drawn from the real log, in both languages, and sent only by the person."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from helpers import known
from playwright.sync_api import sync_playwright, expect

shots = Path(".local/runs"); shots.mkdir(parents=True, exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
# Count a colour over the strokes only: green there means the camera counted.
green = """()=>{const c=document.querySelector('.shareCard canvas'),d=c.getContext('2d').getImageData(0,600,c.width,800).data;let n=0;
 for(let i=0;i<d.length;i+=4)if(d[i]===191&&d[i+1]===250&&d[i+2]===75)n++;return n}"""
share = """window.shared=[];navigator.canShare=()=>true;navigator.share=async({files})=>{window.shared.push([files[0].name,files[0].type,files[0].size]);if(window.shared.length>1)throw new DOMException('','AbortError')}"""
counted = """()=>new Promise((ok,no)=>{const q=indexedDB.open('pete-athlete-lab-v1');q.onsuccess=()=>{const d=q.result,s=d.transaction('state','readwrite').objectStore('state'),g=s.get('main');
 g.onsuccess=()=>{const r=g.result;r.payload.log[0].sets.slice(0,2).forEach(x=>x.counted=true);s.put(r,...(s.keyPath?[]:['main'])).onsuccess=()=>{d.close();ok()}};g.onerror=no}})"""

with TemporaryDirectory() as root, sync_playwright() as pw:
    Path(root, "athlete-lab").symlink_to(Path("docs").resolve())
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/athlete-lab/"
    for engine, page, size in ((pw.webkit, "app-th.html", (390, 844)), (pw.chromium, "app.html", (1280, 800))):
        b = engine.launch(); errors = []; asked = []
        c = b.new_context(locale="th-TH" if page else "en-US", viewport=dict(width=size[0], height=size[1]), accept_downloads=True); p = c.new_page(); known(p)
        p.on("pageerror", lambda e: errors.append(str(e)))
        click = lambda key: p.locator(f'{"dialog " if p.locator("dialog[open]").count() else ""}[data-do="{key}"]:visible').first.click()
        p.goto(base + page); click("day:0"); click("start"); click("begin"); click("ready")
        for turn in range(12):
            p.wait_for_selector("#setForm")
            p.locator("#reps").fill(str((12, 10, 8)[turn % 3])); p.locator("#rir").fill("3")
            if p.locator("#kg").is_visible(): p.locator("#kg").fill("7")
            p.locator("[form=setForm]").click(); click("next")
        p.wait_for_selector("#setForm")
        if p.locator('[data-do="finish"]:visible').count(): click("finish")
        click("complete"); expect(p.locator("main")).to_contain_text("Session recap")
        p.screenshot(path=shots / f"share-{engine.name}-recap.png")
        said = p.locator("main h2").first.inner_text()
        p.on("request", lambda r: asked.append(r.url) if r.url.startswith("http") and "/athlete-lab/" not in r.url else None)
        p.locator('[data-do^="card:"]').first.click(); expect(p.locator('#shareActions [data-do="cardSave"]')).to_be_visible()
        label = p.locator(".shareCard canvas").get_attribute("aria-label")
        import re
        numbers = re.findall(r"\d+", said)[:2]
        assert re.findall(r"\d+", label)[-2:] == numbers, (label, said)
        assert p.evaluate(green) == 0, "nothing was counted by the camera"
        with p.expect_download() as got: click("cardSave")
        file = shots / f"share-{engine.name}-none.png"; got.value.save_as(file); head = file.read_bytes()
        assert re.fullmatch(r"athlete-lab-\d{4}-\d\d-\d\d\.png", got.value.suggested_filename)
        assert head[:8] == b"\x89PNG\r\n\x1a\n" and (int.from_bytes(head[16:20], "big"), int.from_bytes(head[20:24], "big")) == (1080, 1920)
        # Later, from the history, with two sets the camera counted.
        click("close"); p.evaluate(counted); p.add_init_script(share); p.reload()
        click("nav:3") if p.locator('[data-do="nav:3"]').count() else None
        if not p.locator('details [data-do^="card:"]').count(): click("nav:4")
        entry = p.locator('details:has([data-do^="card:"])').first; entry.locator("summary").first.click(); entry.locator('[data-do^="card:"]').click()
        expect(p.locator('[data-do="cardShare"]')).to_be_visible(); assert p.evaluate(green) > 1000
        assert p.evaluate("shared.length") == 0, "never shared without a tap"
        p.wait_for_timeout(500); p.screenshot(path=shots / f"share-{engine.name}-dialog.png")
        with p.expect_download() as got: click("cardSave")
        got.value.save_as(shots / f"share-{engine.name}.png")
        click("cardShare"); p.wait_for_function("shared.length===1"); click("cardShare"); p.wait_for_function("shared.length===2"); p.wait_for_timeout(100)
        assert p.evaluate("shared[0][1]==='image/png'&&shared[0][2]>10000") and "แชร์ไม่ได้" not in p.locator("#msg").inner_text()
        box = p.locator("dialog").evaluate("d=>[d.scrollWidth,d.clientWidth]"); assert box[0] <= box[1], box
        assert not errors and not asked, (errors, asked)
        print("PASS", engine.name, label, flush=True); b.close()
