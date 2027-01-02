"""Full home session and photo deletion in isolated contexts, using the app icon as a test image."""

from playwright.sync_api import sync_playwright, expect
from os import getenv
from helpers import TH, known
from pathlib import Path
import json

base = getenv("LAB_URL", "http://127.0.0.1:5127/athlete-lab/")
assert base in [
    "http://127.0.0.1:5127/athlete-lab/",
    "https://kawinthorn11-collab.github.io/athlete-lab/",
]
with sync_playwright() as pw:
    for engine in [pw.webkit, pw.chromium]:
        browser = engine.launch(headless=True)
        p = browser.new_page(
            locale="th-TH", viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True
        )
        errs = []
        unexpected = []
        p.on("pageerror", lambda e: errs.append(str(e)))
        p.on(
            "request",
            lambda q: (
                unexpected.append(q.url.split("?")[0])
                if q.url.startswith("http")
                and (q.method != "GET" or not q.url.startswith(base) or "?" in q.url)
                else None
            ),
        )
        known(p); p.goto(base + TH, wait_until="networkidle", timeout=90000)

        def click(act):
            p.locator('[data-do="' + act + '"]').first.click()

        def export():
            with p.expect_download() as dl:
                click("export")
            return json.loads(dl.value.path().read_text())

        click("day:0")
        click("place:home")
        expect(p.locator("main")).to_contain_text("Barbell Curl")
        click("easy")
        click("level:easy")
        expect(p.locator("main")).to_contain_text("โหมดเบา")
        click("start")
        click("begin")
        click("ready")
        for i, name in enumerate(
            [
                "Goblet Squat",
                "DB Floor Press",
                "Foot-assisted Pull-up",
                "Glute Bridge",
                "Barbell Curl",
            ]
        ):
            expect(p.locator("h1")).to_have_text(name)
            for field, value in [
                ("reps", "6"),
                ("kg", "0" if i in [2, 3] else "2"),
                ("rir", "3"),
            ]:
                if p.locator("#" + field).is_visible():  # Bodyweight moves ask for no weight.
                    p.locator("#" + field).fill(value)
            p.locator("[form=setForm]").click()
            if i < 4:
                expect(p.locator("h1")).to_have_text("Rest")
                click("next")
        expect(p.locator("h1")).to_have_text("Cool down")
        click("complete")
        expect(p.locator("main")).to_contain_text("5 เซ็ต")
        p.reload()
        click("nav:4")
        expect(p.locator("main")).to_contain_text("บ้าน")
        click("photos")
        p.locator("#picture").set_input_files("assets/icon-192.png")
        expect(p.locator("figure img")).to_be_visible()
        click("close")
        click("profile")
        click("data")
        data = export()
        assert (
            len(data["photos"]) == 1
            and len(data["log"][0]["sets"]) == 5
            and data["log"][0]["place"] == "home"
        )
        click("close")
        click("photos")
        click("removePhoto:0")
        click("deletePhoto:0")
        expect(p.locator("figure img")).to_have_count(0)
        click("close")
        click("profile")
        click("data")
        assert not export()["photos"]
        assert not unexpected and not errs, (unexpected, errs)
        print(
            engine.name,
            "PASS home A all five sets, cooldown, history, local photo roundtrip and removal",
        )
        browser.close()
