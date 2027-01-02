"""What a stranger meets: a light first visit, the safety notice, backup reminders, the report form and a late camera download."""
import json, os, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from helpers import TH, known
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect

shots = Path(".local/runs"); shots.mkdir(parents=True, exist_ok=True)
sent = {}
class Count(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def copyfile(self, src, dst):
        sent[self.path] = sent.get(self.path, 0) + os.fstat(src.fileno()).st_size if hasattr(src, "fileno") else 0
        super().copyfile(src, dst)

with TemporaryDirectory() as root, sync_playwright() as pw:
    Path(root, "athlete-lab").symlink_to(Path("docs").resolve())
    for engine in (pw.webkit, pw.chromium):
        sent.clear()
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Count, directory=root))
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/athlete-lab/"
        b = engine.launch()
        c = b.new_context(locale="th-TH", viewport=dict(width=390, height=844), is_mobile=True, has_touch=True, accept_downloads=True)
        p = c.new_page(); errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        click = lambda key: p.locator(f'[data-do="{key}"]:visible').first.click()
        snap = lambda name: p.wait_for_timeout(500) or p.screenshot(path=shots / f"launch-{engine.name}-{name}.png")
        known(p); p.goto(base + TH, wait_until="networkidle")
        expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้", timeout=60000)
        first = sum(sent.values()) / 1e6
        twice = [k for k in sent if sent[k] > 1.5 * (Path("docs") / (k.split("/athlete-lab/")[-1] or "index.html")).stat().st_size]
        print(engine.name, f"first visit {first:.1f} MB, sent twice:", twice, flush=True)
        # WebKit does not share its browser cache with the worker, so the photo file comes twice there.
        assert first < (30 if engine.name == "webkit" else 22) and not any("vision/" in k for k in sent), (first, twice)

        # The first session shows the notice, the second does not.
        click("day:0"); click("start")
        expect(p.locator(".doctorNote")).to_contain_text("ปรึกษาแพทย์"); snap("notice")
        click("close"); click("start"); expect(p.locator(".doctorNote")).to_be_visible()
        click("close"); click("day:1" if p.locator('[data-do^="cardio:"]').count() == 0 else "day:0")
        click("day:0"); click("start"); click("begin"); click("finish"); click("complete")
        click("nav:0"); click("day:0"); click("start")
        expect(p.locator('[data-do="begin"]')).to_have_text("เริ่มวอร์มอัป"); expect(p.locator(".doctorNote")).to_have_count(0)
        click("close")

        # Three sessions without a file bring the reminder. A file or "later" ends it.
        expect(p.locator(".backupCard")).to_have_count(0)
        click("profile"); click("data")
        expect(p.locator("dialog")).to_contain_text("ยังไม่เคยสำรอง"); expect(p.locator("#kept")).to_contain_text("เบราว์เซอร์")
        with p.expect_download() as d: click("export")
        data = json.loads(Path(d.value.path()).read_text())
        expect(p.locator("dialog")).to_contain_text("สำรองล่าสุด"); click("close")
        now = p.evaluate("Date.now()") - 60000
        p.evaluate("localStorage.removeItem('athlete-lab-backup')")
        data["cardio"] = [dict(place="gym", kind="W", start=now - i * 86400000 - 600000, elapsed=600000, end=now - i * 86400000) for i in (3, 2, 1)]
        file = Path(root) / "b.json"; file.write_text(json.dumps(data))
        click("profile"); click("data"); p.locator("#backup").set_input_files(file); click("restore")
        expect(p.locator("#notice")).to_contain_text("นำเข้าข้อมูลแล้ว"); expect(p.locator(".backupCard")).to_have_count(0)
        p.evaluate("localStorage.removeItem('athlete-lab-backup')"); p.reload()
        expect(p.locator(".backupCard")).to_contain_text("3 ครั้ง"); p.locator(".backupCard").scroll_into_view_if_needed(); snap("backup")
        click("later"); expect(p.locator(".backupCard")).to_have_count(0); p.reload()
        expect(p.locator(".hero")).to_be_visible(); expect(p.locator(".backupCard")).to_have_count(0)
        p.evaluate("localStorage.removeItem('athlete-lab-backup-later')"); p.reload()
        with p.expect_download(): p.locator('.backupCard [data-do="export"]').click()
        expect(p.locator(".backupCard")).to_have_count(0); p.reload()
        expect(p.locator(".hero")).to_be_visible(); expect(p.locator(".backupCard")).to_have_count(0)

        # The report holds device details only.
        click("profile"); click("report")
        note = p.locator("#deviceNote").input_value()
        assert re.search(r"^Version: [0-9a-f]{14}$", note, re.M) and "Browser: " in note and len(note.splitlines()) == 3, note
        expect(p.locator("dialog")).to_contain_text("support@athletelab.dev"); expect(p.locator('[data-do="sendReport"]')).to_have_text("เขียนอีเมล")
        # LINE opens outside the app and carries nothing in its address.
        p.evaluate("window.open=(...a)=>{window.opened=a}"); click("lineChat"); assert p.evaluate("window.opened")==["https://line.me/R/ti/p/%40900ickpl","_blank","noopener"]
        snap("report"); click("close")

        # Camera: kept on request, survives with the server gone.
        click("profile"); expect(p.locator('#pack [data-do="pack"]')).to_be_visible(); click("pack")
        expect(p.locator("#pack")).to_contain_text("กล้องนับครั้งใช้ออฟไลน์ได้แล้ว", timeout=60000)
        server.shutdown(); server.server_close()
        size = p.evaluate("async()=>{const r=await fetch('./vision/pose.task');return (await r.arrayBuffer()).byteLength}")
        assert size == Path("docs/vision/pose.task").stat().st_size
        click("close"); p.reload(); expect(p.locator(".hero")).to_be_visible()

        # Deleting everything also forgets the notice.
        click("profile"); click("data"); click("reset"); click("doReset")
        p.wait_for_function("()=>!localStorage.getItem('athlete-lab-safety')")
        assert not errors, errors
        print(engine.name, "PASS launch"); b.close()
