"""Run the actual local model on Chromium's test-pattern video source. No device access."""

from playwright.sync_api import sync_playwright, expect
from helpers import TH, keep_camera, known
from os import getenv
from pathlib import Path
from sys import argv

# Optional local MediaPipe test fixture. This test never uses a physical camera.
positive = "--reference" in argv
options = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
if positive:
    file = Path(".local/pose.y4m").resolve(strict=True)
    options.append("--use-file-for-fake-video-capture=" + str(file))

base = getenv("LAB_URL", "http://127.0.0.1:5127/athlete-lab/")
assert base in [
    "http://127.0.0.1:5127/athlete-lab/",
    "https://kawinthorn11-collab.github.io/athlete-lab/",
]
with sync_playwright() as pw:
    b = pw.chromium.launch(
        headless=True,
        args=options,
    )
    c = b.new_context(locale="th-TH")
    p = c.new_page()
    errors = []
    outbound = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: print(m.type, m.text[:230]))
    c.on(
        "request",
        lambda r: (
            outbound.append(r.url)
            if not r.url.startswith(base) or r.method != "GET"
            else None
        ),
    )
    known(p); p.goto(base + TH, wait_until="networkidle", timeout=90000)
    expect(p.locator(".connection")).to_contain_text("ออฟไลน์ได้", timeout=90000)
    keep_camera(p)
    c.set_offline(True)
    p.reload()
    p.locator('[data-do="nav:2"]').click()
    for _ in range(2):
        p.locator('[data-do="scan"]').click()
        p.locator('[data-do="camera"]').click()
        if positive:
            expect(p.locator("#angle")).to_contain_text("จับจากสะโพก", timeout=20000)
            assert p.evaluate(
                """()=>{
              const canvas=document.querySelector(".camera canvas")
              return canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data.some(x=>x>0)
            }"""
            )
        else:
            expect(p.locator("#angle")).to_contain_text("ยังไม่เห็นตัวคน", timeout=20000)
        assert p.evaluate(
            """()=>{window.testTrack=document.querySelector('video').srcObject.getVideoTracks()[0];return window.testTrack.readyState==='live'}"""
        )
        p.locator('[data-do="close"]').click()
        assert p.evaluate("window.testTrack.readyState==='ended'")
    assert not errors and not outbound, (errors, outbound)
    print(
        "PASS offline WASM inference ×2,",
        "detected a front view and drew markers" if positive else "no-person fallback",
        "camera track closed, no external requests",
    )
    b.close()
