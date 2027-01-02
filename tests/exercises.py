"""Open every move in the running app: picture or clip, slider, breath and substitutes."""

from playwright.sync_api import sync_playwright, expect
from os import getenv
from helpers import TH, known
from pathlib import Path
from json import loads

base = getenv("LAB_URL", "http://127.0.0.1:5127/athlete-lab/")
assert base in [
    "http://127.0.0.1:5127/athlete-lab/",
    "https://kawinthorn11-collab.github.io/athlete-lab/",
]
filmed = loads(Path("assets/moves/moves.json").read_text())
out = Path(".local/runs")
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    p = b.new_page(
        locale="th-TH", reduced_motion="reduce",
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
    )
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    known(p); p.goto(base + TH, wait_until="networkidle", timeout=90000)
    expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้", timeout=90000)

    def click(key):
        p.locator(f'[data-do="{key}"]').first.click()

    click("nav:2")
    keys = p.locator(".catalog .move").evaluate_all("els=>els.map(el=>el.dataset.do)")
    assert len(set(keys)) == 84
    sheet_rows = []
    for key in keys:
        click(key)
        move = key.split(":")[1]
        title = p.locator("#dialogTitle").inner_text()
        expect(p.locator("#frame")).to_have_value("0")
        assert p.locator("#playDemo use").get_attribute("href") == "#i-play"
        slide = """(s,pct)=>{s.value=String(pct);s.dispatchEvent(new Event('input',{bubbles:true}));return document.querySelector('#breath').textContent}"""
        info = filmed[move]
        if info.get("still"):
            # A photo pair: both load, and the slider changes from one end of the move to the other.
            p.wait_for_timeout(50)
            sizes = p.locator(".pair img").evaluate_all(
                "async e=>{await Promise.all(e.map(x=>x.decode()));return e.map(x=>x.naturalWidth)}"
            )
            assert len(sizes) == 2 and min(sizes) > 200, (key, sizes)
            shown = []
            for pct in [0, 25, 50, 75, 100]:
                cue = p.locator("#frame").evaluate(slide, pct)
                assert cue.startswith("ออก") and len(cue) > 6, (key, pct, cue)
                shown.append(float(p.locator(".pair img").last.evaluate("e=>e.style.opacity")))
            assert shown[0] == 0 and shown[-1] == 1 and shown == sorted(shown), (key, shown)
            assert p.locator("#frame").evaluate(slide, 50).startswith("เข้า"), title
        else:
            # A clip: the slider seeks and the breath follows its two halves.
            video = p.locator(".demo video")
            expect(video).to_have_js_property("readyState", 4, timeout=15000)
            seen = []
            for pct in [0, 25, 75, 95]:
                cue = p.locator("#frame").evaluate(slide, pct)
                first = pct / 100 < info["turn"]
                assert cue.startswith("เข้า" if first == info["down"] else "ออก"), (key, pct, cue)
                seen.append(video.evaluate("v=>v.currentTime/v.duration"))
            assert all(abs(x - y / 100) < 0.03 for x, y in zip(seen, [0, 25, 75, 95])), (key, seen)
        sheet_rows.append([title, move])
        click("close")
        expect(p.locator("dialog")).to_be_hidden()
    assert not errors, errors
    # A contact sheet of both ends of every move, for review by eye.
    sheet = b.new_page(locale="th-TH", viewport={"width": 1500, "height": 1200}, device_scale_factor=1)
    known(sheet); sheet.goto(base + "licenses.txt")
    sheet.evaluate(
        """rows=>{document.body.innerHTML='<h1>PETE / ATHLETE LAB</h1><main>'+rows.map(([t,m])=>`<section><h2>${t}</h2><img src="./moves/${m}-0.webp"><img src="./moves/${m}-1.webp"></section>`).join('')+'</main>';
        const s=document.createElement('style');s.textContent='body{margin:0;background:#101211;color:#f5f5eb;font:15px system-ui;padding:28px}h1{margin:0 0 18px}main{display:grid;grid-template-columns:repeat(7,1fr);gap:16px}h2{font-size:14px;margin:0 0 6px}img{width:49%;height:150px;object-fit:contain;background:#26282a}';document.head.append(s)}""",
        sheet_rows,
    )
    sheet.wait_for_load_state("networkidle")
    sheet.screenshot(path=str(out / "exercise-review.png"), full_page=True)
    b.close()
print("PASS opened", len(sheet_rows), "moves:", sum(not v.get("still") for v in filmed.values()), "clips, the rest photo pairs")
