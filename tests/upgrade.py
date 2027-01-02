"""Simulate a first-release install with a paused session, then update on same origin."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from helpers import known
from tempfile import TemporaryDirectory
from functools import partial
from threading import Thread
from subprocess import run
from playwright.sync_api import sync_playwright, expect


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        # Real hosts answer /app with app.html.
        found = super().translate_path(path)
        return found + ".html" if not Path(found).exists() and Path(found + ".html").exists() else found


with TemporaryDirectory() as root, sync_playwright() as pw:
    d = Path(root)
    archive = run(
        ["git", "archive", "da7c43a638aeeec9f2d7194a1566b908438d8338", "docs"],
        capture_output=True,
        check=True,
    )
    run(["tar", "-x", "-C", root], input=archive.stdout, check=True)
    site = d / "athlete-lab"
    for engine in (pw.webkit, pw.chromium):
        if site.exists():
            site.unlink()
        site.symlink_to(d / "docs")
        s = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
        thread = Thread(target=s.serve_forever, daemon=True)
        thread.start()
        url = f"http://127.0.0.1:{s.server_port}/athlete-lab/"
        b = engine.launch(headless=True)
        c = b.new_context(locale="th-TH")
        p = c.new_page()

        def click(key):
            p.locator(f'[data-do="{key}"]').first.click()

        known(p); p.goto(url, wait_until="domcontentloaded", timeout=65000)
        expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้", timeout=60000)
        click("day:0")
        click("place:home")
        click("start")
        click("begin")
        click("ready")
        p.locator("#reps").fill("7")
        p.locator("#kg").fill("2")
        p.locator("#rir").fill("3")
        p.locator("#setForm button").last.click()
        expect(p.locator("h1")).to_have_text("Rest")
        click("pause")
        expect(p.locator("h1")).to_have_text("Paused")
        site.unlink()
        site.symlink_to(Path("docs").resolve())
        p.evaluate(
            "async()=>{const r=await navigator.serviceWorker.ready;await r.update();return true}"
        )
        for _ in range(600):
            if p.evaluate("async()=>!!(await navigator.serviceWorker.ready).waiting"):
                break
            p.wait_for_timeout(100)
        else:
            raise RuntimeError("no pending service worker")
        landing = c.new_page()
        p.close()
        p = landing
        # A page opened in the same instant can hang in Chromium while the workers swap (7 of 40 runs).
        p.wait_for_timeout(1500)
        known(p); p.goto(url, wait_until="domcontentloaded", timeout=65000)
        p.wait_for_url("**/app-th")  # Sent on from the old address. The first release was Thai only, so an old log opens in Thai.
        expect(p.locator("h1")).to_have_text("Paused")
        click("voice")
        expect(p.locator("#chosen")).to_have_value("studio-us")
        click("close")
        click("pause")
        expect(p.locator("h1")).to_have_text("Rest")
        expect(p.locator("main")).to_contain_text("บันทึกแล้ว 1 เซ็ต")
        click("next")
        expect(p.locator("main")).to_contain_text("เซ็ต 2 / 3")
        caches = p.evaluate("async()=>await caches.keys()")
        assert (
            len(caches) == 1
            and caches[0].split("-")[-1] in Path("docs/sw.js").read_text()
        ), caches
        print(
            engine.name,
            "upgrade PASS existing session, latest service worker and voice selector",
        )
        b.close()
        s.shutdown()
        s.server_close()
        thread.join()
