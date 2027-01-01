"""The goal page: every goal, every place and every weekday gives a workout today, and a log already there is left alone."""
import datetime, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect

shots = Path(".local/runs"); shots.mkdir(parents=True, exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
read = """async()=>new Promise(ok=>{const q=indexedDB.open('pete-athlete-lab-v1');q.onsuccess=()=>{const d=q.result,g=d.transaction('state').objectStore('state').get('main');g.onsuccess=()=>{d.close();ok(g.result?.payload??null)}}})"""

with TemporaryDirectory() as root, sync_playwright() as pw:
    Path(root, "athlete-lab").symlink_to(Path("docs").resolve())
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/athlete-lab/"
    for engine, size in ((pw.webkit, (390, 844)), (pw.chromium, (1280, 800))):
        b = engine.launch(); errors = []
        goals = ("strong", "muscle", "lean", "ball"); spots = ("bare", "db", "gym")
        for n in range(7):
            day = datetime.datetime(2027, 1, 4 + n, 12); goal = goals[n % 4]; spot = spots[n % 3]
            c = b.new_context(locale="th-TH", viewport=dict(width=size[0], height=size[1])); p = c.new_page(); p.clock.install(time=day)
            p.on("pageerror", lambda e: errors.append(str(e)))
            click = lambda key: p.locator(f'{"dialog " if p.locator("dialog[open]").count() else ""}[data-do="{key}"]:visible').first.click()
            p.goto(base); click("plan"); assert p.evaluate(read) is None
            p.locator(f'#goalForm input[value="{goal}"]').check(); p.locator(f'#goalForm input[value="{spot}"]').check()
            week = p.locator("#goalWeek li"); expect(week).to_have_count(7); expect(week.first).to_have_class("lift")
            walks = 3 if goal == "lean" else 2
            expect(p.locator("#goalWeek small")).to_contain_text(f"{walks} วัน"); assert ("บาส" in p.locator("#goalWeek small").inner_text()) == (goal == "ball")
            shown = week.evaluate_all("all=>all.map(x=>x.className)")
            p.locator("#goalForm .primary").click()
            expect(p.locator(".hero h1")).to_have_text(re.compile("Full.*Body A", re.S)); expect(p.locator('[data-do="start"]').first).to_be_visible()
            expect(p.locator('.days [aria-pressed="true"]')).to_contain_text(f"{4+n:02}")
            p.wait_for_timeout(200); own = p.evaluate(read)["profile"]
            assert (own["goal"], own["first"], own["anchor"], own["bulk"]) == (goal, n, "2027-01-04", goal == "muscle"), own
            assert own["place"] == ("gym" if spot == "gym" else "home") and (spot == "gym" or own["gear"] == (["db"] if spot == "db" else [])), own
            # The calendar says what the preview promised, over the turn of the week.
            kinds = {"W": "walk", "C": "walk", "R": "off"}
            got = []
            for w in (1, 2):
                click("nav:1"); click(f"selectWeek:{w}")
                got += [("lift" if "Full" in t else "off" if "Rest" in t else "walk") for t in p.locator(".planrow b").all_inner_texts()]
            assert got[n:n + 7] == shown, (got, shown)
            assert ("บอล" in p.locator("main").inner_text()) == (goal == "ball")
            p.reload(); expect(p.locator(".hero h1")).to_contain_text("Body A"); c.close()
        # Train once, then change the goal: the start day and the log stay as they are.
        c = b.new_context(locale="th-TH", viewport=dict(width=size[0], height=size[1])); p = c.new_page(); p.clock.install(time=datetime.datetime(2027, 1, 7, 12)); p.on("pageerror", lambda e: errors.append(str(e)))
        p.goto(base); click("plan"); p.locator("#goalForm .primary").click(); click("start"); click("begin"); click("ready")
        p.locator("#reps").fill("8"); p.locator("#rir").fill("3")
        if p.locator("#kg").is_visible(): p.locator("#kg").fill("0")
        p.locator("#setForm .primary").click(); click("finish"); click("complete"); p.wait_for_timeout(300)
        before = p.evaluate(read); assert len(before["log"]) == 1
        p.clock.set_fixed_time(datetime.datetime(2027, 1, 9, 12)); p.reload()
        click("profile"); expect(p.locator('dialog [data-do="goal"]')).to_contain_text("แข็งแรงขึ้น"); click("goal")
        p.screenshot(path=shots / f"goal-{engine.name}-change.png")
        p.locator('#goalForm input[value="ball"]').check(); p.locator("#goalForm .primary").click(); p.wait_for_timeout(300)
        after = p.evaluate(read); assert after["log"] == before["log"] and after["profile"] == {**before["profile"], "goal": "ball", "bulk": False}, after["profile"]
        # Someone from before goals existed keeps the same week, and can choose one.
        c.close(); c = b.new_context(locale="th-TH", viewport=dict(width=size[0], height=size[1])); p = c.new_page(); p.clock.install(time=datetime.datetime(2027, 1, 9, 12)); p.on("pageerror", lambda e: errors.append(str(e)))
        p.add_init_script("localStorage.setItem('athlete-lab-welcome',1)"); p.goto(base); expect(p.locator(".hero h1")).to_contain_text("ball")
        click("goal"); expect(p.locator('#goalForm input[value="ball"]')).to_be_checked(); expect(p.locator('#goalForm input[value="gym"]')).to_be_checked()
        p.locator('#goalForm input[value="lean"]').check(); p.locator("#goalForm .primary").click(); expect(p.locator(".hero h1")).to_contain_text("Body A"); expect(p.locator('main [data-do="goal"]')).to_have_count(0)
        assert not errors, errors
        b.close(); print("PASS", engine.name, flush=True)
