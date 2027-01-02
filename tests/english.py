"""The English page: first visit, every screen without Thai, shared data, switching back and offline use."""
import re, sys
from pathlib import Path
from helpers import EN, TH, known
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5127/athlete-lab/"
runs = Path(".local/runs"); runs.mkdir(parents=True, exist_ok=True)
thai = re.compile("[\u0e01-\u0e3a\u0e40-\u0e7f]+[^\n]*")
words = """() => [document.body.innerText, document.title,
  ...[...document.querySelectorAll('*')].flatMap(e => ['aria-label','title','placeholder','alt'].map(a => e.getAttribute(a) || ''))].join('\\n')"""

with sync_playwright() as p:
    for engine, width, height in (("webkit", 390, 844), ("chromium", 1280, 800)):
        b = getattr(p, engine).launch()
        c = b.new_context(locale="en-US", viewport=dict(width=width, height=height), reduced_motion="reduce")
        g = c.new_page(); errors = []
        g.set_default_timeout(8000)
        g.on("pageerror", lambda e: errors.append(str(e)))
        def clean(name, shot=True):
            g.wait_for_timeout(250)
            found = thai.search(g.evaluate(words))
            assert not found, (engine, name, found.group())
            wide = g.evaluate("document.documentElement.scrollWidth - innerWidth")
            assert wide <= 0, (engine, name, "too wide", wide)
            if shot: g.screenshot(path=runs / f"en-{engine}-{name}.png")
        def do(action):
            inside = "dialog " if g.locator("dialog[open]").count() else ""
            g.locator(f'{inside}[data-do="{action}"]:visible').first.click()
        def shut():
            if g.locator("dialog[open]").count(): g.keyboard.press("Escape")
        known(g); g.goto(base + EN); g.wait_for_selector("nav button")
        assert g.evaluate("document.documentElement.lang") == "en"
        for n, name in enumerate(("home", "program", "moves", "food", "stats")):
            do(f"nav:{n}"); clean(name)
            g.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); clean(name + "-open", False)
        # A whole workout, then the pages that now have data.
        do("nav:1"); do("planDay:0"); do("start"); clean("start", False)
        do("begin"); clean("warm")
        do("ready"); clean("set")
        for action in ("scan", "swap", "skip", "finish"):
            if g.locator(f'[data-do="{action}"]:visible').count():
                do(action); clean("in " + action); g.keyboard.press("Escape")
        g.fill("#reps", "9"); g.fill("#kg", "12"); g.fill("#rir", "3"); g.locator("[form=setForm]").click()
        g.wait_for_selector('[data-do="next"]'); clean("rest")
        do("editSet:0"); clean("edit", False); g.keyboard.press("Escape")
        do("next"); do("finish"); clean("finish", False)
        do("complete"); clean("done"); shut()
        do("nav:4"); do("cardio:W"); clean("walk"); g.wait_for_timeout(1000); do("stopCardio"); clean("walk done", False); shut()
        do("nav:3"); assert "฿" not in g.inner_text("main"); do("menu:0"); g.locator(".dish summary").first.click()
        g.locator('[data-do^="eat:"]:visible').first.click(); clean("eaten"); shut()
        do("nav:4"); g.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); clean("stats-data")
        assert "Full Body" in g.inner_text("main")
        do("nav:3"); do("foodTab:1"); g.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); clean("meals", False)
        assert g.locator(".dish").count() == 28 and "฿" not in g.inner_text("main")
        do("cuisine:thai"); g.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); clean("thai pack", False); assert g.locator(".dish").count() == 28
        do("cuisine:global"); do("foodTab:0")
        # Every dialog the pages offer, except those that leave the page or start something.
        skip = re.compile(r"^(nav|lang|start|begin|update|syncIn|syncOut|syncWipe|erase|foodTab|cuisine|aim|skipSetup|meal|timer|uneat)")
        opened = set()
        for n in range(5):
            do(f"nav:{n}")
            for action in g.evaluate("[...new Set([...document.querySelectorAll('main [data-do],#tools [data-do]')].map(e => e.dataset.do))]"):
                if skip.match(action) or action in opened: continue
                opened.add(action)
                target = g.locator(f'[data-do="{action}"]:visible')
                if not target.count() or not target.first.is_enabled(): continue
                target.first.click(); clean(f"dialog {n} {action}", False)
                if g.locator("dialog[open]").count():
                    g.evaluate("document.querySelectorAll('dialog details').forEach(d => d.open = true)"); clean(f"dialog {n} {action} open", False)
                    g.keyboard.press("Escape")
                do(f"nav:{n}")
        print(engine, "dialogs", len(opened), flush=True)
        # The log is one and the same in both languages.
        do("lang"); g.wait_for_url("**/app-th.html"); g.wait_for_selector("nav button")
        assert g.evaluate("document.documentElement.lang") == "th" and thai.search(g.inner_text("nav"))
        g.reload(); g.wait_for_selector("nav button"); assert g.url.endswith(TH)
        g.goto(base + EN); g.wait_for_url("**/app-th.html"); g.wait_for_selector("nav button")  # The choice is remembered.
        do("lang"); g.wait_for_url("**/app.html"); g.wait_for_selector("nav button")
        if engine == "chromium":
            g.evaluate("navigator.serviceWorker.ready"); g.reload(); g.wait_for_selector("nav button")
            c.set_offline(True)
            for path in ("app.html", "app"):
                known(g); g.goto(base + path); g.wait_for_selector("nav button"); clean("offline", False)
            c.set_offline(False)
        assert not errors, errors
        b.close()
        # English is the default everywhere. A Thai link opens in Thai.
        b = getattr(p, engine).launch(); g = b.new_page(locale="th-TH"); known(g); g.goto(base + EN); g.wait_for_selector("nav button")
        assert g.evaluate("document.documentElement.lang") == "en"; g.goto(base + TH); g.wait_for_selector("nav button")
        assert g.evaluate("document.documentElement.lang") == "th"
        b.close(); print("PASS", engine, flush=True)
