"""Check responsive layouts and WCAG A/AA rules in disposable contexts."""

from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from helpers import TH, known
from os import getenv

base = getenv("LAB_URL", "http://127.0.0.1:5127/athlete-lab/")
assert base in [
    "http://127.0.0.1:5127/athlete-lab/",
    "https://kawinthorn11-collab.github.io/athlete-lab/",
]
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    issues = []
    for w, h in [
        (375, 812),
        (390, 844),
        (430, 932),
        (768, 1024),
        (906, 523),
        (1024, 768),
        (1440, 900),
    ]:
        p = b.new_page(
            locale="th-TH", viewport=dict(width=w, height=h),
            is_mobile=w <= 430,
            has_touch=w <= 430,
            reduced_motion="reduce",
        )
        p.add_init_script(path="node_modules/axe-core/axe.min.js")
        known(p); p.goto(base + TH, wait_until="networkidle", timeout=90000)

        def click(x):
            p.locator('[data-do="' + x + '"]').first.click()

        def audit(view):
            p.evaluate("document.fonts.ready.then(()=>true)")
            bad = p.evaluate(
                """()=>Array.from(document.querySelectorAll('#scroll,main,nav,button,summary,dialog[open],.hero h1,header')).filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>[el.nodeName,el.innerText.slice(0,24),el.scrollWidth-el.clientWidth])"""
            )
            if bad:
                issues.append([w, view, bad])
            if w in (390, 1440):
                failures = p.evaluate(
                    """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(x=>x.target)])"""
                )
                if failures:
                    issues.append([w, view, failures])

        for i in range(7):
            click("day:" + str(i))
            audit("day" + str(i))
        for i in range(1, 5):
            click("nav:" + str(i))
            audit("tab" + str(i))
        click("voice")
        audit("coach")
        click("close")
        click("profile")
        audit("profile")
        click("data")
        audit("data")
        click("close")
        click("nav:2")
        click("move:assisted")
        audit("demo")
        click("close")
        click("nav:0")
        click("day:0")
        click("start")
        click("begin")
        click("ready")
        expect(p.locator("#reps")).to_be_visible()
        audit("workout")
        p.close()
        print(w, "done", flush=True)
    print("Issues", issues[:38], flush=True)
    assert not issues
    b.close()
