"""Disposable browser profiles only. Never use the user's local storage or camera."""

from datetime import datetime, timezone, timedelta
from pathlib import Path
from helpers import TH, known
from playwright.sync_api import sync_playwright, expect
from tempfile import TemporaryDirectory
from urllib.parse import urlparse
import os, sys, json, uuid

base = os.getenv("LAB_URL", "http://127.0.0.1:5127/athlete-lab/")
assert urlparse(base).path == "/athlete-lab/"
assert urlparse(base).hostname in ["127.0.0.1", "kawinthorn11-collab.github.io"]
out = Path(".local/runs")
out.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=8000)


def run(pw, engine, width, height):
    print(engine.name, width, base, flush=True)
    errors = []
    external = []
    rejected = []
    browser = engine.launch(headless=True)
    context = browser.new_context(
        viewport=dict(width=width, height=height),
        is_mobile=width < 500,
        has_touch=width < 500,
        timezone_id="Asia/Bangkok",
        locale="th-TH",
        device_scale_factor=1,
    )
    context.on(
        "request",
        lambda r: (
            external.append(r.url.split("?")[0])
            if r.url.startswith("http")
            and (not r.url.startswith(base) or r.method != "GET" or "?" in r.url)
            else None
        ),
    )
    page = context.new_page()
    page.set_default_timeout(6500)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console", lambda m: errors.append(m.text[:250]) if m.type == "error" else None
    )
    page.on(
        "response", lambda r: rejected.append(r.status) if r.status >= 400 else None
    )
    page.add_init_script(
        """Object.defineProperty(window, 'speechSynthesis', {value:undefined});Object.defineProperty(navigator,'mediaDevices',{value:undefined});"""
    )
    get = page.locator

    def click(id):
        get('[data-do="' + id + '"]').first.click()

    def fill(id, value):
        get("#" + id).fill(str(value))

    def submit(id):
        get("[form=setForm]" if id == "setForm" else "#" + id + " button:not([type=button])").click()

    def see(sel, text):
        expect(get(sel).first).to_contain_text(text)

    def shot(name):
        page.evaluate(
            "async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images).filter(i=>{const r=i.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0}).map(i=>i.decode()));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}"
        )
        page.screenshot(
            animations="disabled", path=out / f"{engine.name}-{width}-{name}.png"
        )

    def layout():
        assert page.evaluate(
            """()=>[document.documentElement,document.body,document.querySelector('#scroll'),...document.querySelectorAll('dialog[open]')].every(el=>el.scrollWidth<=el.clientWidth+1)"""
        ), page.evaluate("document.body.innerText.slice(0,200)")

    def check_state():
        assert not errors and not external and not rejected, (
            errors,
            external,
            rejected,
        )
        assert not get("#danger").inner_text()

    def upload(id, name, body):
        get("#" + id).set_input_files(
            dict(
                name=name,
                mimeType="text/csv" if name.endswith(".csv") else "application/json",
                buffer=body.encode(),
            )
        )

    try:
        known(page); page.goto(base + TH, wait_until="networkidle", timeout=90000)
        expect(get(".connection")).to_contain_text("ออฟไลน์ได้", timeout=90000)
        print(" worker controls page", flush=True)
        click("day:0")
        layout()
        shot("home")
        click("place:home")
        see("main", "Foot-assisted Pull-up")
        see("main", "Barbell Curl")
        layout()
        shot("home-kit")
        page.reload()
        click("day:0")
        see("main", "Foot-assisted Pull-up")
        click("gear")
        for k in ["db", "pull", "bar"]:
            get("#gear-" + k).uncheck()
        click("saveGear")
        see("main", "Bodyweight Squat")
        expect(get("main")).not_to_contain_text("Barbell Curl")
        click("place:gym")
        see("main", "Goblet Squat")
        for i in range(1, 5):
            click("nav:" + str(i))
            layout()
            shot(["", "program", "library", "fuel", "stats"][i])
        see("main", "unavailable")
        expect(get(".measure")).to_have_count(0)
        click("voice")
        see("dialog", "ไม่มีเสียงอังกฤษ")
        click("close")
        click("nav:2")
        click("move:squat")
        layout()
        shot("move")
        click("demo")
        click("close")
        click("scan")
        click("camera")
        see("#angle", "ไม่รองรับกล้อง")
        click("close")
        click("nav:1")
        click("selectWeek:5")
        see("main", "Full Body B")
        click("split")
        get("#split").check()
        submit("profileForm")
        click("nav:1")
        click("selectWeek:5")
        see("main", "Upper Body")
        see("main", "Lower Body")
        click("split")
        get("#split").uncheck()
        submit("profileForm")
        click("nav:1")
        click("selectWeek:1")
        click("planDay:0")
        click("start")
        click("begin")
        see("h1", "Warm up")
        click("pause")
        see("h1", "Paused")
        page.reload()
        see("h1", "Paused")
        click("pause")
        click("ready")
        see("h1", "Goblet Squat")
        layout()
        shot("workout")
        fill("reps", "")  # An emptied field is refused.
        submit("setForm")
        see("h1", "Goblet Squat")
        fill("reps", 8)
        fill("kg", 2.125)
        fill("rir", 3)
        submit("setForm")
        see("h1", "Goblet Squat")
        fill("kg", 2.5)
        submit("setForm")
        see("h1", "Rest")
        click("moreRest")
        expect(get("#partTime")).to_have_text("01:45")
        click("pause")
        see("h1", "Paused")
        page.reload()
        see("h1", "Paused")
        click("pause")
        see("h1", "Rest")
        if engine.name == "chromium":
            context.set_offline(True)
        # WebKit offline navigation is tested separately in offline.py with a stopped server.
        page.reload()
        see("h1", "Rest")
        click("next")
        see("main", "เซ็ต 2 / 3")
        click("skip")
        click("confirmSkip")
        see("h1", "DB Floor Press")
        click("swap")
        click("swapTo:wall")
        see("h1", "Wall Push-up")
        click("finish")
        click("complete")
        see("main", "Session recap")
        see("main", "Goblet Squat")
        page.reload()
        click("nav:4")
        see("main", "Full Body A")
        click("cardio:W")
        expect(get("#cardioTime")).not_to_have_text("00:00")
        click("pause")
        click("pause")
        click("stopCardio")
        fill("effort", 4)
        for key, v in [("talk", "medium"), ("energy", "ok"), ("hunger", "ok")]:
            get("#" + key).select_option(v)
        submit("checkForm")
        see("main", "Easy Walk")
        expect(get('[data-do="cardio:C"]')).to_have_count(0)  # Nobody chose basketball.
        click("cardio:N")
        click("discardTimer")
        click("confirmDiscard")
        click("nav:3")
        click("menu:0")
        get(".dish summary").first.click()
        click("eat:21")
        see("main", "จาก 1 มื้อ")
        click("uneat:0")
        see("main", "จาก 0 มื้อ")
        print(" session, recovery, meals OK", flush=True)
        click("nav:4")
        click("manual")
        fill("bpm", 1)
        submit("manualForm")
        expect(get("dialog")).to_be_visible()
        fill("bpm", 100)
        submit("manualForm")
        see("main", "manual")
        expect(get(".measure")).to_have_count(0)
        click("csv")
        upload("csvFile", "invalid.csv", "time,bpm\ninvalid,bad")
        see("#msg", "ไฟล์ไม่ถูกต้อง")
        stamp = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat(
            timespec="seconds"
        )
        csv = f"time,bpm\n{stamp},100"
        upload("csvFile", "workout.csv", csv)
        click("importHR")
        see("main", "imported")
        expect(get(".measure circle")).to_have_count(2)
        assert "NaN" not in get(".measure").inner_html()
        click("csv")
        upload("csvFile", "duplicate.csv", csv)
        click("importHR")
        see("#msg", "เวลาซ้ำ")
        click("close")
        click("profile")
        click("data")
        upload("backup", "invalid.json", '{"version":"bad"}')
        see("#msg", "ไฟล์ไม่ถูกต้อง")
        with page.expect_download() as event:
            click("export")
        raw = event.value.path().read_text()
        assert len(json.loads(raw)["log"]) == 1
        click("reset")
        click("close")
        click("nav:4")
        see("main", "Full Body A")
        click("profile")
        click("data")
        click("protect")
        pin = uuid.uuid4().hex
        fill("pass", pin)
        fill("pass2", pin)
        submit("protectForm")
        with page.expect_download() as event:
            click("export")
        sealed = event.value.path().read_text()
        assert "sealed" in sealed and "pulse" not in sealed
        click("lock")
        get("#unlockForm").wait_for()
        fill("pass", pin)
        submit("unlockForm")
        click("nav:4")
        see("main", "Full Body A")
        click("profile")
        click("data")
        click("reset")
        click("doReset")
        get(".hero").wait_for()
        click("nav:4")
        see("main", "unavailable")
        expect(get("main")).not_to_contain_text("Full Body A")
        click("profile")
        click("data")
        upload("backup", "restore.json", sealed)
        fill("pass", pin)
        submit("backupPass")
        click("restore")
        click("nav:4")
        see("main", "Full Body A")
        page.reload()
        click("nav:4")
        see("main", "Full Body A")
        layout()
        check_state()
        print(
            " PASS • reload, TTS fallback, camera fallback, validation, encryption, export/import, reset, no errors or outbound calls",
            flush=True,
        )
    except Exception as e:
        print(
            "FAIL",
            str(e)[:900],
            errors,
            external,
            rejected,
            page.locator("body").inner_text()[-950:],
            flush=True,
        )
        page.screenshot(path=out / "failed.png")
        raise
    finally:
        context.close()
        browser.close()


with sync_playwright() as pw:
    for name, width, height in [("webkit", 390, 844), ("chromium", 1440, 960)]:
        if len(sys.argv) == 1 or name in sys.argv:
            run(pw, getattr(pw, name), width, height)
