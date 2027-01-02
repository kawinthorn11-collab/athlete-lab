"""The four setup steps: each choice shapes the week, units convert, targets appear, skipping works, and a log already there is left alone."""
import datetime, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from helpers import EN, TH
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
    for engine, size in ((pw.webkit, (390, 844)), (pw.chromium, (1440, 900))):
        b = engine.launch(); errors = []
        def visit(day, locale="en-US", page=EN):
            c = b.new_context(locale=locale, viewport=dict(width=size[0], height=size[1]), reduced_motion="reduce"); p = c.new_page(); p.clock.install(time=day)
            p.on("pageerror", lambda e: errors.append(str(e))); p.goto(base + page); return c, p
        def click(p, key): p.locator(f'{"dialog " if p.locator("dialog[open]").count() else ""}[data-do="{key}"]:visible').first.click()
        def pick(p, name, value): p.locator(f'#goalForm input[name="{name}"][value="{value}"]').check()
        def fits(p):
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), "too wide"
            box = p.locator(".setupNav").bounding_box(); assert box["y"] + box["height"] <= size[1] + 1, box
        goals = ("muscle", "lean", "maintain"); spots = ("gym", "db", "bare"); sports = dict(walk="Walk", run="Run", ball="Basketball", cycle="Ride", mobility="Mobility")
        for n in range(7):
            day = datetime.datetime(2027, 1, 4 + n, 12); goal = goals[n % 3]; spot = spots[n % 3]; sport = list(sports)[n % 5]; days = 3 + n % 2
            c, p = visit(day); expect(p.locator("#goalForm")).to_be_visible(); expect(p.locator("nav")).to_be_hidden(); assert p.evaluate(read) is None
            fits(p); pick(p, "goal", goal)
            if n == 0: p.wait_for_timeout(500); p.screenshot(path=shots / f"setup-{engine.name}-1.png")
            click(p, "setupStep:1"); pick(p, "spot", spot); pick(p, "days", days); expect(p.locator("#goalWeek small")).to_contain_text(f"{days} lifting"); fits(p)
            if n == 0: p.screenshot(path=shots / f"setup-{engine.name}-2.png")
            click(p, "setupStep:1"); pick(p, "cardio", sport); fits(p)
            if n == 0: p.screenshot(path=shots / f"setup-{engine.name}-3.png")
            # Going back keeps what was chosen.
            click(p, "setupStep:-1"); expect(p.locator(f'input[name="spot"][value="{spot}"]')).to_be_checked()
            week = p.locator("#goalWeek li"); expect(week).to_have_count(7); expect(week.first).to_have_class("lift"); shown = week.evaluate_all("all=>all.map(x=>x.className)")
            click(p, "setupStep:1"); click(p, "setupStep:1"); expect(p.locator('input[name="unit"][value="lb"]')).to_be_checked()
            p.fill('[name="weight"]', "180"); p.fill('[name="feet"]', "5"); p.fill('[name="inches"]', "11"); p.fill('[name="age"]', "30"); p.select_option('[name="sex"]', "m")
            expect(p.locator("#goalTarget")).to_contain_text("kcal"); first = p.locator("#goalTarget").inner_text(); fits(p)
            pick(p, "unit", "kg"); assert p.input_value('[name="weight"]') == "81.65" and p.input_value('[name="height"]') == "180", (p.input_value('[name="weight"]'), p.input_value('[name="height"]'))
            pick(p, "unit", "lb"); assert p.input_value('[name="weight"]') == "180.01" or p.input_value('[name="weight"]') == "180", p.input_value('[name="weight"]')
            if n == 0: p.screenshot(path=shots / f"setup-{engine.name}-4.png")
            if n % 2: pick(p, "level", "starter")
            p.fill('[name="weight"]', "180"); p.locator("#setupDone").click()
            expect(p.locator('[data-do="start"]').first).to_be_visible(); expect(p.locator('.days [aria-pressed="true"]')).to_contain_text(f"{4+n:02}")
            expect(p.locator("main")).to_contain_text("2 ×" if n % 2 else "3 ×")
            p.wait_for_timeout(200); own = p.evaluate(read)["profile"]
            assert (own["goal"], own["first"], own["anchor"], own["bulk"], own["cardio"], own["days"], own["unit"]) == (goal, n, "2027-01-04", goal == "muscle", sport, days, "lb"), own
            assert abs(own["kg"] - 81.6466) < .001 and own["height"] == 180.3 and own["age"] == 30, own
            assert own["place"] == ("gym" if spot == "gym" else "home") and (spot == "gym" or own["gear"] == (["db"] if spot == "db" else [])), own
            # The calendar says what the preview promised, over the turn of the week.
            got = []
            for w in (1, 2):
                click(p, "nav:1"); click(p, f"selectWeek:{w}")
                got += [("lift" if "Body" in t else "off" if "Rest" in t else "walk") for t in p.locator(".planrow b").all_inner_texts()]
            assert got[n:n + 7] == shown, (got, shown)
            click(p, "selectWeek:2"); assert sports[sport] in p.locator("main").inner_text()
            for tab in range(5):
                click(p, f"nav:{tab}"); assert sport == "ball" or not re.search("basketball|dribbl|court", p.locator("main").inner_text(), re.I), (sport, tab)
            p.reload(); expect(p.locator(".hero h1")).to_contain_text("Body"); c.close()
        # Skipping gives a usable plan and can be undone from the front page.
        c, p = visit(datetime.datetime(2027, 1, 7, 12)); click(p, "skipSetup"); expect(p.locator(".hero")).to_be_visible(); p.reload(); expect(p.locator(".hero")).to_be_visible(); expect(p.locator("#goalForm")).to_have_count(0)
        assert p.evaluate(read)["profile"]["age"] is None and p.evaluate(read)["profile"]["onboard"] is False
        click(p, "goal"); expect(p.locator("dialog #goalForm")).to_be_visible(); click(p, "close"); expect(p.locator("dialog[open]")).to_have_count(0); c.close()
        # Train once, then change the plan: the start day and the log stay as they are. In Thai.
        c, p = visit(datetime.datetime(2027, 1, 7, 12), "th-TH", TH); click(p, "skipSetup"); click(p, "goal")
        for _ in range(3): click(p, "setupStep:1")
        p.locator("#setupDone").click(); expect(p.locator("dialog[open]")).to_have_count(0); click(p, "start"); click(p, "begin"); click(p, "ready"); p.locator("[form=setForm]").click(); click(p, "finish"); click(p, "complete"); p.wait_for_timeout(300)
        before = p.evaluate(read); assert len(before["log"]) == 1
        p.clock.set_fixed_time(datetime.datetime(2027, 1, 9, 12)); p.reload()
        click(p, "profile"); click(p, "goal"); pick(p, "goal", "lean"); click(p, "setupStep:1"); click(p, "setupStep:1"); pick(p, "cardio", "cycle"); p.screenshot(path=shots / f"goal-{engine.name}-change.png"); click(p, "setupStep:1"); p.locator("#setupDone").click(); expect(p.locator("dialog[open]")).to_have_count(0); p.wait_for_timeout(300)
        after = p.evaluate(read); assert after["log"] == before["log"] and after["profile"] == {**before["profile"], "goal": "lean", "bulk": False, "cardio": "cycle"}, (before["profile"], after["profile"])
        c.close(); assert not errors, errors
        b.close(); print("PASS", engine.name, flush=True)
