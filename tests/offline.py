"""Test offline navigation without relying on browser network emulation."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from helpers import TH, known
from functools import partial
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from urllib.request import urlopen


class Serve(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with TemporaryDirectory() as root, sync_playwright() as pw:
    Path(root, "athlete-lab").symlink_to(Path("docs").resolve())
    for engine in (pw.webkit, pw.chromium):
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Serve, directory=root))
        url = f"http://127.0.0.1:{server.server_port}/athlete-lab/"
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        b = engine.launch(headless=True)
        p = b.new_page(
            locale="th-TH", is_mobile=True, has_touch=True, viewport={"width": 390, "height": 844}
        )
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.add_init_script(
            """
            const play=HTMLMediaElement.prototype.play
            HTMLMediaElement.prototype.play=function(){
              this.addEventListener('playing',()=>document.body.dataset.played='yes',{once:true})
              return play.call(this)
            }
            Object.defineProperty(window,'speechSynthesis',{value:undefined})
        """
        )
        known(p); p.goto(url + TH, wait_until="networkidle")
        expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้", timeout=30000)
        print(
            engine.name,
            p.evaluate(
                "async()=>[navigator.serviceWorker.controller?.state,(await (await caches.open((await caches.keys())[0])).keys()).length]"
            ),
        )
        server.shutdown()
        server.server_close()
        thread.join()
        try:
            urlopen(url, timeout=2)
        except OSError:
            pass
        else:
            raise AssertionError("server still running")
        p.reload(wait_until="networkidle", timeout=10000)
        p.locator('[data-do="voice"]').first.click()
        expect(p.locator("dialog")).to_contain_text("ไม่มีเสียงอังกฤษ")
        p.locator('[data-do="testVoice"]').click()
        expect(p.locator("body")).to_have_attribute("data-played", "yes")
        p.locator('[data-do="close"]').click()
        p.locator('[data-do="day:0"]').click()
        p.locator('[data-do="start"]').click()
        p.locator('[data-do="begin"]').click()
        expect(p.locator("h1")).to_contain_text("Warm up")
        p.reload()
        expect(p.locator("h1")).to_contain_text("Warm up")
        assert not errors, errors
        print(
            "PASS offline reload + US Coach without TTS + start + reload with HTTP server stopped"
        )
        b.close()
