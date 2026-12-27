"""Read actual exercise frames and breathing directions from the running app."""

from playwright.sync_api import sync_playwright, expect
from os import getenv
from pathlib import Path

base = getenv("LAB_URL", "http://127.0.0.1:5127/athlete-lab/")
assert base in [
    "http://127.0.0.1:5127/athlete-lab/",
    "https://kawinthorn11-collab.github.io/athlete-lab/",
]
out = Path(".local/runs")
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    p = b.new_page(
        reduced_motion="reduce",
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
    )
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(base, wait_until="networkidle", timeout=90000)
    expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้", timeout=90000)

    def click(key):
        p.locator(f'[data-do="{key}"]').first.click()

    click("nav:2")
    keys = p.locator(".catalog .move").evaluate_all("els=>els.map(el=>el.dataset.do)")
    assert len(set(keys)) == 21
    rows = []
    for key in keys:
        click(key)
        title = p.locator("#dialogTitle").inner_text()
        expect(p.locator("#frame")).to_have_value("0")
        assert p.locator("#playDemo use").get_attribute("href") == "#i-play"

        def frame(pct):
            return p.locator("#frame").evaluate(
                """(slider,pct)=>{
              slider.value=String(pct)
              slider.dispatchEvent(new Event('input',{bubbles:true}))
              return [document.querySelector('.demo svg').outerHTML,document.querySelector('#breath').textContent]
            }""",
                pct,
            )

        strip = []
        for pct in [0, 25, 50, 75, 100]:
            img, cue = frame(pct)
            assert cue.startswith("ออก") and len(cue) > 6 and "NaN" not in img, (
                key,
                pct,
                cue,
            )
            strip.append(img)
        assert len(set(strip)) == 5
        img, cue = frame(50)
        assert cue.startswith("เข้า") and img == strip[2], (title, cue)
        rows.append([title, strip])
        click("close")
    assert not errors, errors
    # A contact sheet of rendered SVG frames, separate from screenshots of the UI.
    sheet = b.new_page(viewport={"width": 1420, "height": 1200}, device_scale_factor=1)
    sheet.set_content(
        """<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:#101211;color:#f5f5eb;font:17px system-ui,sans-serif;padding:34px}
    header{display:flex;justify-content:space-between;align-items:center;padding-bottom:22px}
    h1{font-size:34px;font-weight:900;letter-spacing:-1.7px;margin:0}
    b{color:#bffa4b;font-variant-numeric:tabular-nums;margin-right:12px}
    small{color:#bbc2b8;letter-spacing:1.4px;font-weight:600}
    main{display:grid;grid-template-columns:1fr 1fr;gap:0 28px}
    section{border-top:1px solid #424942;padding:14px 0 10px}
    svg{width:20%}h2{font-size:17px;margin:0 0 6px}
    </style><header><h1><b>PETE /</b> ATHLETE LAB</h1><small>21 EXERCISES &nbsp; / &nbsp; 0 · 25 · 50 · 75 · 100%</small></header><main></main>"""
    )
    sheet.evaluate(
        """rows=>rows.forEach(([label,strip],i)=>{
       const section=document.createElement('section')
       const title=document.createElement('h2')
       const no=document.createElement('b')
       no.textContent=String(i+1).padStart(2,'0')
       title.append(no,label)
       section.append(title)
       const poses=document.createElement("div")
       poses.innerHTML=strip.join("")
       section.append(poses)
       document.querySelector("main").append(section)
    })""",
        rows,
    )
    sheet.screenshot(path=out / "exercise-review.png", full_page=True)
    print(
        "PASS reviewed 21 exercises, reduced motion, 105 SVG frames and reversal of breathing cues"
    )
    b.close()
