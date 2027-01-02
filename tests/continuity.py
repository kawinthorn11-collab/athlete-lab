"""Check the selected week, cross-tab privacy, and locked-out stale writes."""

from playwright.sync_api import sync_playwright, expect
from os import getenv
from helpers import TH, known

base = getenv("LAB_URL", "http://127.0.0.1:5127/athlete-lab/")
assert base in {
    "http://127.0.0.1:5127/athlete-lab/",
    "https://kawinthorn11-collab.github.io/athlete-lab/",
}
with sync_playwright() as pw:
    for engine in (pw.webkit, pw.chromium):
        b = engine.launch(headless=True)
        c = b.new_context(
            locale="th-TH", viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True
        )
        errors = []

        def click(p, key):
            p.locator(f'[data-do="{key}"]').first.click()

        def start():
            p = c.new_page()
            p.on("pageerror", lambda e: errors.append(str(e)))
            known(p); p.goto(base + TH, wait_until="networkidle", timeout=90000)
            expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้", timeout=90000)
            return p

        a = start()
        click(a, "nav:1")
        click(a, "selectWeek:9")
        click(a, "planDay:5")
        click(a, "cardio:W")
        click(a, "beginCardio:W")  # first session: the safety notice comes first
        expect(a.locator("#cardioTime")).to_be_visible()
        expect(a.locator("main")).to_contain_text("16–24 นาที")
        a.reload()
        expect(a.locator("#cardioTime")).to_be_visible()
        expect(a.locator("main")).to_contain_text("16–24 นาที")
        stale = start()
        click(a, "pause")
        expect(a.locator('[data-do="pause"]')).to_contain_text("ฝึกต่อ")
        # An earlier view of the session must not overwrite a newer revision.
        click(stale, "pause")
        expect(stale.locator("#danger")).to_contain_text("บันทึกไม่ได้")
        click(a, "profile")
        click(a, "data")
        click(a, "reset")
        click(a, "doReset")
        for page in [a, stale]:
            expect(page.locator(".hero")).to_be_visible(timeout=15000)
            expect(page.locator("#danger")).to_be_empty()
            assert page.evaluate(
                """async()=>{
      const db=await new Promise((res,rej)=>{const req=indexedDB.open('pete-athlete-lab-v1');req.onsuccess=()=>res(req.result);req.onerror=rej})
      try{
        return await new Promise((res,rej)=>{const req=db.transaction('state').objectStore('state').count();req.onsuccess=()=>res(req.result===0);req.onerror=rej})
      }finally{db.close()}
   }"""
            )
        click(a, "day:0")
        click(a, "place:home")
        expect(a.locator("main")).to_contain_text("Barbell Curl")
        a.reload()
        click(a, "day:0")
        expect(a.locator("main")).to_contain_text("Barbell Curl")
        expect(a.locator("#danger")).to_be_empty()
        assert not errors, errors
        print(
            engine.name,
            "PASS selected week 9, stale write refused, two tabs after reset, empty IDB, fresh write",
        )
        b.close()
