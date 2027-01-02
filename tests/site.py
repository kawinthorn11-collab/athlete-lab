"""The public site on a host with clean addresses: the landing page, /app offline, old addresses, search and share files, 404 and legal pages."""
from fnmatch import fnmatch
import re, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
from threading import Thread
from urllib.error import HTTPError
from urllib.request import urlopen
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright, expect
from PIL import Image

docs = Path("docs"); runs = Path(".local/runs"); runs.mkdir(parents=True, exist_ok=True)


class Host(SimpleHTTPRequestHandler):
    """`strict` sends app.html on to /app the way Cloudflare Pages does; GitHub Pages serves both."""
    strict = False
    def log_message(self, *a): pass
    def do_GET(self):
        path, _, _ = self.path.partition("?")
        if self.strict and path.endswith(".html"):
            self.send_response(308); self.send_header("Location", re.sub(r"(index)?\.html$", "", path)); self.end_headers(); return
        if (docs / (path[1:] + ".html")).is_file(): self.path = path + ".html"
        elif path != "/" and not (docs / path[1:]).is_file():
            body = (docs / "404.html").read_bytes(); self.send_response(404); self.send_header("Content-Type", "text/html"); self.end_headers(); self.wfile.write(body); return
        super().do_GET()


def rules(path):
    """What Cloudflare Pages would add from _headers: every matching block in order, "! Name" takes one away."""
    found, on = {}, False
    for line in (docs / "_headers").read_text().splitlines():
        if not line.strip() or line.startswith("#"): continue
        if not line.startswith(" "): on = fnmatch(path, line)
        elif on and line.strip().startswith("! "): found.pop(line.strip()[2:], None)
        elif on: name, _, value = line.strip().partition(": "); found[name] = found[name] + ", " + value if name in found else value
    return found


class Strict(Host):
    strict = True
    def end_headers(self):
        for name, value in rules(self.path.partition("?")[0]).items(): self.send_header(name, value)
        super().end_headers()


def serve(kind):
    s = ThreadingHTTPServer(("127.0.0.1", 0), partial(kind, directory="docs")); Thread(target=s.serve_forever, daemon=True).start()
    return s, f"http://127.0.0.1:{s.server_port}"


def files(url):
    get = lambda p: urlopen(url + p).read().decode()
    assert "Sitemap: https://athletelab.dev/sitemap.xml" in get("/robots.txt")
    tree = ElementTree.fromstring(get("/sitemap.xml"))
    for loc in tree.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc"):
        path = loc.text.removeprefix("https://athletelab.dev"); assert urlopen(url + path).status == 200, path
    try: urlopen(url + "/some/lost/page"); raise AssertionError("no 404")
    except HTTPError as e: assert e.code == 404 and "No rep here" in e.read().decode()
    assert rules("/sw.js")["Cache-Control"] == "no-store" and rules("/app")["Cache-Control"] == "no-cache" and rules("/vision/pose.task")["Cache-Control"] == "public, max-age=86400"
    assert all(rules("/")[x] for x in ("Content-Security-Policy", "X-Content-Type-Options", "Referrer-Policy", "Strict-Transport-Security")) and "__" not in (docs / "_headers").read_text()
    assert Image.open(docs / "og-image.png").size == (1200, 630)
    for path, image in (("/", "og-image.png"), ("/app", "og-image.png"), ("/app-th", "share-th.jpg")):
        page = get(path)
        for part in ("og:title", "og:description", "og:url", "og:image", "og:image:alt"): assert page.count(f'property="{part}"') == 1, (path, part)
        assert 'name="twitter:card" content="summary_large_image"' in page and f'name="twitter:image" content="https://athletelab.dev/{image}"' in page, path
        assert f'rel="canonical" href="https://athletelab.dev{path}"' in page, path
    for name, lang, start in (("app", "en", "/app"), ("app.th", "th", "/app-th")):
        import json; m = json.loads(get(f"/{name}.webmanifest")); assert (m["lang"], m["start_url"], m["scope"], m["name"]) == (lang, start, "/app", "Athlete Lab"), m
    old = re.compile(r"PETE\b|Kawinthorn|easymoneyawmsniper|AirPods|06:00|JEV\b")
    for f in docs.rglob("*"):
        if f.suffix in (".html", ".js", ".css", ".webmanifest", ".txt", ".xml") and "vision" not in f.parts: assert not old.search(f.read_text()), (f, old.search(f.read_text()).group())


audit = """() => { const bad = [];
  for (const i of document.images) if (!i.hasAttribute('alt')) bad.push('no alt ' + i.src);
  if (document.documentElement.scrollWidth > innerWidth) bad.push('wide ' + document.documentElement.scrollWidth);
  for (const e of document.querySelectorAll('h1,h2,h3,p,a,li,dd,dt,summary')) { const r = e.getBoundingClientRect(); if (r.width && !e.matches('.skip') && (r.right > innerWidth + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline')) bad.push('clip ' + e.textContent.slice(0, 40)); }
  return bad; }"""
thai = re.compile("[\u0e01-\u0e3a\u0e40-\u0e7f]")

with sync_playwright() as pw:
    for kind in (Host, Strict):
        server, url = serve(kind); files(url)
        for engine, size in ((pw.webkit, (390, 844)), (pw.chromium, (1440, 900)), (pw.chromium, (768, 1024))):
            b = engine.launch(); c = b.new_context(locale="en-US", viewport=dict(width=size[0], height=size[1]), reduced_motion="reduce"); p = c.new_page(); errors = []; outside = []
            p.on("pageerror", lambda e: errors.append(str(e))); p.on("console", lambda m: m.type == "error" and errors.append(m.text))
            c.on("request", lambda r: r.url.startswith("http") and not r.url.startswith(url) and outside.append(r.url))
            p.add_init_script(path="node_modules/axe-core/axe.min.js") if engine is pw.chromium else None
            def picture(path, **more):
                # Taking a picture adds a style of its own, which the page's strict policy refuses. Only that is forgiven.
                before = len(errors); p.screenshot(path=path, **more); extra = errors[before:]; del errors[before:]
                assert all("style" in e for e in extra), extra
            p.goto(url + "/", wait_until="networkidle"); expect(p.locator("h1")).to_contain_text("12-Week Strength")
            for i in p.locator("img").all(): i.scroll_into_view_if_needed()
            p.evaluate("Promise.all([...document.images].map(i => i.decode()))"); p.evaluate("scrollTo(0,0)")
            assert not p.evaluate(audit), (size, p.evaluate(audit)); assert not thai.search(p.inner_text("body"))
            if engine is pw.chromium:
                found = p.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => n.target)])"); assert not found, found
            picture(runs / f"land-{size[0]}.png"); picture(runs / f"land-{size[0]}-full.png", full_page=True)
            cta = p.get_by_role("link", name="Start Week 1 Free (No Card Required)").first; box = cta.bounding_box(); assert box["y"] + box["height"] <= size[1], box
            expect(p.locator("#open")).to_be_hidden(); expect(p.locator("[data-selling]").first).to_be_hidden(); assert p.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.length)") == 0
            for legal in ("privacy", "terms", "refund", "nothing-here"):
                p.goto(f"{url}/{legal}"); assert not p.evaluate(audit), (legal, p.evaluate(audit)); picture(runs / f"land-{size[0]}-{legal}.png")
            errors[:] = [e for e in errors if "404" not in e]  # The lost page is meant to answer 404.
            # Into the app, through the setup, and then the same address with the server gone.
            p.goto(url + "/"); p.get_by_role("link", name="Start Week 1 Free (No Card Required)").first.click(); p.wait_for_url(url + "/app")
            expect(p.locator("#goalForm")).to_be_visible(); p.locator('[data-do="skipSetup"]').click(); expect(p.locator(".hero")).to_be_visible()
            p.goto(url + "/"); expect(p.locator("#open")).to_be_visible(); expect(p.locator("#start")).to_be_hidden(); p.locator("#open").click(); p.wait_for_url(url + "/app")
            expect(p.locator(".connection")).to_contain_text("offline", timeout=60000)
            assert p.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.map(x => x.scope))") == [url + "/app"]
            if engine is pw.webkit: server.shutdown(); server.server_close()
            else: c.set_offline(True)
            for path in ("/app", "/app-th", "/app"):
                if path == "/app-th": p.locator('[data-do="lang"]').first.click()
                elif p.url.endswith("-th"): p.locator('[data-do="lang"]').first.click()
                else: p.reload()
                p.wait_for_url(url + path); expect(p.locator(".hero")).to_be_visible()
            for n in range(5): p.locator(f'[data-do="nav:{n}"]:visible').last.click()
            # A set logged without a connection is still there after another offline start.
            p.locator('[data-do="nav:0"]:visible').last.click(); p.locator('[data-do="day:0"]').click(); p.locator('[data-do="start"]').click(); p.locator('[data-do="begin"]').click(); p.locator('[data-do="ready"]').last.click()
            p.fill("#reps", "8"); p.locator("[form=setForm]").click(); expect(p.locator("h1")).to_have_text("Rest"); p.reload(); expect(p.locator("h1")).to_have_text("Rest")
            assert not errors and not outside, (errors, outside)
            b.close(); print("PASS", kind.__name__, engine.name, size, flush=True)
            if engine is pw.webkit: server, url = serve(kind)
        server.shutdown(); server.server_close()
