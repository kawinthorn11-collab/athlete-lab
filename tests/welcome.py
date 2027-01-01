"""The first visit: the welcome page, five real counted squats, and what a person meets when they come back."""
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect

shots = Path(".local/runs"); shots.mkdir(parents=True, exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

with TemporaryDirectory() as root, sync_playwright() as pw:
    Path(root, "athlete-lab").symlink_to(Path("docs").resolve())
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/athlete-lab/"
    # Five squats from the four positions of the study sheet.
    film = Path(root, "squats.y4m")
    still = [subprocess.check_output(["ffmpeg", "-v", "error", "-i", "tests/fixtures/squat-study.webp", "-vf", f"crop=iw/2:ih/2:{n%2}*iw/2:{n//2}*ih/2,scale=480:480,pad=640:480:80:0:gray,format=yuv420p", "-frames:v", "1", "-f", "rawvideo", "pipe:1"]) for n in range(4)]
    with film.open("wb") as y:
        y.write(b"YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\n")
        for n, times in [(0, 30)] + [(1, 5), (2, 5), (3, 10), (2, 5), (1, 5), (0, 14)] * 5 + [(0, 60)]: y.write((b"FRAME\n" + still[n]) * times)
    for engine, size in ((pw.webkit, (390, 844)), (pw.webkit, (375, 600)), (pw.webkit, (1280, 800)), (pw.chromium, (1280, 800))):
        b = engine.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", f"--use-file-for-fake-video-capture={film}"] if engine is pw.chromium else [])
        c = b.new_context(locale="th-TH", viewport=dict(width=size[0], height=size[1])); p = c.new_page(); errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        click = lambda key: p.locator(f'{"dialog " if p.locator("dialog[open]").count() else ""}[data-do="{key}"]:visible').first.click()
        for page in ("en.html", ""):
            p.goto(base + page); expect(p.locator(".welcome h1")).to_be_visible(); p.evaluate("localStorage.removeItem('athlete-lab-lang')"); expect(p.locator("nav")).to_be_hidden()
            p.evaluate("document.fonts.ready")
            # Both choices are on the first screen, nothing covers the words and nothing runs off the side.
            boxes = p.evaluate("['.tally','.welcome h1','.welcome p','[data-do=try]','[data-do=plan]'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})")
            assert all(x[0] >= 0 and x[2] <= size[0] and x[3] <= size[1] for x in boxes), boxes
            tally, rest = boxes[0], boxes[1:]
            assert all(tally[2] <= x[0] or tally[0] >= x[2] or tally[3] <= x[1] or tally[1] >= x[3] for x in rest), (page, size, boxes)
        p.screenshot(path=shots / f"welcome-{engine.name}-{size[0]}.png")
        # Looking is not choosing: a reload still greets. After "today's workout" it does not.
        p.reload(); expect(p.locator(".welcome")).to_be_visible(); click("plan")
        # Neither is opening the goal page. The plan is made when it is accepted.
        expect(p.locator("#goalForm")).to_be_visible(); expect(p.locator("nav")).to_be_hidden(); p.reload(); click("plan")
        p.locator("#goalForm .primary").click()
        expect(p.locator(".hero")).to_be_visible(); expect(p.locator("nav")).to_be_visible(); expect(p.locator(".tryCard")).to_be_visible()
        p.reload(); expect(p.locator(".hero")).to_be_visible(); expect(p.locator(".welcome")).to_have_count(0)
        click("try"); expect(p.locator("dialog .doctorNote")).to_be_visible()
        if engine is pw.chromium:
            tones = "window.tones=0;const s=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(){window.tones++;return s.apply(this,arguments)}"
            p.evaluate("()=>{" + tones + "}"); click("camera"); expect(p.locator("dialog .doctorNote")).to_have_count(0)
            expect(p.locator("dialog video")).to_be_visible(timeout=20000)
            p.evaluate("window.track=document.querySelector('dialog video').srcObject.getVideoTracks()[0]")
            expect(p.locator("#repCount")).to_have_text("2", timeout=60000); p.screenshot(path=shots / "welcome-counting.png")
            expect(p.locator(".trialDone")).to_be_visible(timeout=180000); p.screenshot(path=shots / "welcome-done.png")
            assert p.evaluate("window.track.readyState") == "ended" and p.evaluate("window.tones") == 5, p.evaluate("window.tones")
            click("try"); expect(p.locator("dialog .doctorNote")).to_have_count(0); expect(p.locator("#repCount")).to_have_text("0")
            # Trying the camera is not training: nothing goes into the log.
            click("close"); click("nav:4"); expect(p.locator("main")).not_to_contain_text("Air Squat")
        else: click("close")
        # Wiping the device makes it new again.
        click("profile"); click("data"); click("reset"); click("doReset"); expect(p.locator(".welcome")).to_be_visible(timeout=15000)
        assert not errors, errors
        b.close(); print("PASS", engine.name, size, flush=True)
    # A device that already holds a log goes straight to it, even if it never saw the welcome page.
    b = pw.webkit.launch(); p = b.new_page(locale="th-TH"); p.goto(base); p.locator('[data-do="plan"]').click()
    p.locator("#goalForm .primary").click(); expect(p.locator(".hero")).to_be_visible(); p.wait_for_timeout(400); p.evaluate("localStorage.removeItem('athlete-lab-welcome')"); p.reload()
    expect(p.locator(".hero")).to_be_visible(); expect(p.locator(".welcome")).to_have_count(0); b.close(); print("PASS old log")
