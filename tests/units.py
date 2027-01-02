"""Pounds and kilograms: the default, the fields, a switch in the middle of a set, and the log staying in kilograms."""
import sys
from pathlib import Path
from helpers import EN, TH, known
from playwright.sync_api import expect, sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5127/athlete-lab/"
runs = Path(".local/runs"); runs.mkdir(parents=True, exist_ok=True)
read = """() => new Promise((ok, no) => { const r = indexedDB.open('pete-athlete-lab-v1'); r.onerror = no;
  r.onsuccess = () => { const d = r.result, q = d.transaction('state').objectStore('state').get('main');
    q.onsuccess = () => { d.close(); ok(q.result.payload); }; }; })"""

with sync_playwright() as p:
    for engine, width, height in (("webkit", 390, 844), ("chromium", 1280, 800)):
        b = getattr(p, engine).launch()
        for locale, page, unit in (("en-GB", EN, "kg"), ("th-TH", TH, "กก.")):
            g = b.new_page(locale=locale); known(g); g.goto(base + page); g.locator('[data-do="profile"]').first.click()
            assert f"({unit})" in g.inner_text("#profileForm"), (locale, unit); g.close()
        g = b.new_page(locale="en-US", viewport=dict(width=width, height=height), reduced_motion="reduce")
        g.set_default_timeout(8000); errors = []; g.on("pageerror", lambda e: errors.append(str(e)))
        def do(action):
            inside = "dialog " if g.locator("dialog[open]").count() else ""
            g.locator(f'{inside}[data-do="{action}"]:visible').first.click()
        def submit(form): g.locator("[form=setForm]" if form == "setForm" else f"#{form} button.primary").click(); g.wait_for_timeout(200)
        def log(): g.wait_for_timeout(300); return g.evaluate(read)
        def near(a, b): assert abs(a - b) < 1e-6, (engine, a, b)
        known(g); g.goto(base + EN); do("profile")
        assert "Starting weight (lb)" in g.inner_text("#profileForm")
        g.screenshot(path=runs / f"lb-{engine}-profile.png")
        g.fill("#weight", "180"); submit("profileForm"); near(log()["profile"]["kg"], 81.6466266)
        do("nav:1"); do("planDay:0"); do("start"); do("begin"); do("ready")
        do("loadSettings"); g.fill("#barMass", "45"); g.fill("#plateStep", "2.5"); g.fill("#dumbStep", "5")
        g.screenshot(path=runs / f"lb-{engine}-gear.png"); submit("loadForm")
        near(log()["profile"]["barMass"], 20.41165665)
        g.fill("#reps", "10"); g.fill("#kg", "50"); g.fill("#rir", "3"); do("step:kg:1")
        assert g.input_value("#kg") == "55" and "55 lb × 1 dumbbell" in g.inner_text("#weightDetail")
        g.locator("#kg").scroll_into_view_if_needed(); g.screenshot(path=runs / f"lb-{engine}-set.png")
        # The same weight, not the same number, after a switch in the middle of a set.
        do("loadSettings"); do("unit:kg"); expect(g.locator("#barMass")).to_have_value("20.41")
        g.keyboard.press("Escape"); assert g.input_value("#kg") == "24.95"
        do("loadSettings"); do("unit:lb"); expect(g.locator("#barMass")).to_have_value("45"); g.keyboard.press("Escape"); assert g.input_value("#kg") == "55", g.input_value("#kg")
        assert g.input_value("#reps") == "10"
        submit("setForm"); near(log()["active"]["sets"][0]["kg"], 24.94758035)
        do("editSet:0"); assert g.input_value("#fixKg") == "55"; g.fill("#fixKg", "1000"); submit("editSet")
        near(log()["active"]["sets"][0]["kg"], 453.59237)
        do("editSet:0"); g.fill("#fixKg", "60"); submit("editSet"); do("next")
        assert g.input_value("#kg") == "60"; assert log()["active"]["restEnd"] is None; g.reload(); g.wait_for_selector("#kg"); assert g.input_value("#kg") == "60"
        do("finish"); do("complete"); g.wait_for_timeout(300)
        assert "60 lb × 1 dumbbell" in g.inner_text("main"); near(log()["log"][0]["sets"][0]["kg"], 27.2155422)
        opened = "document.querySelectorAll('details').forEach(d => d.open = true)"
        do("nav:3"); g.evaluate(opened); do("weigh"); g.fill("#weighKg", "181.5"); submit("weighForm")
        near(log()["weights"][0]["kg"], 82.327015155); g.evaluate(opened)
        assert "Weight (lb)" in g.inner_text("main") and "181.5" in g.inner_text("main")
        do("nav:4"); g.evaluate(opened); text = g.inner_text("main")
        assert "Heaviest weight used · lb" in text and " kg" not in text, text
        g.locator("#trend").scroll_into_view_if_needed(); g.screenshot(path=runs / f"lb-{engine}-stats.png")
        do("lang"); g.wait_for_selector('nav button'); do("nav:4"); assert "ปอนด์" in g.inner_text("main")
        assert not errors, errors
        b.close(); print("PASS", engine, flush=True)
