"""Free and Pro, sign-in, payment and sync, in a build with accounts switched on. Everything runs on this computer."""
import json, os, re, subprocess, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.request import Request, urlopen
from playwright.sync_api import sync_playwright, expect

built = Path(".local/cloud-site"); runs = Path(".local/runs"); runs.mkdir(parents=True, exist_ok=True)
SITE, DATA = 5142, 5143
site, data = f"http://127.0.0.1:{SITE}", f"http://127.0.0.1:{DATA}"
shop = "https://shop.example.com/checkout/buy/"
subprocess.run(["node", "build.mjs"], check=True, stdout=subprocess.DEVNULL, env={**os.environ, "OUT": str(built) + "/", "SUPABASE_URL": data, "SUPABASE_ANON_KEY": "sb_publishable_test", "LEMONSQUEEZY_CHECKOUT_MONTHLY": shop + "m", "LEMONSQUEEZY_CHECKOUT_YEARLY": shop + "y", "LEMONSQUEEZY_CHECKOUT_LIFETIME": shop + "l", "LEMONSQUEEZY_PORTAL_URL": "https://shop.example.com/billing"})


class Host(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        path, _, query = self.path.partition("?")
        if (built / (path[1:] + ".html")).is_file(): self.path = path + ".html"
        super().do_GET()


host = ThreadingHTTPServer(("127.0.0.1", SITE), partial(Host, directory=str(built))); Thread(target=host.serve_forever, daemon=True).start()
thai = re.compile("[\u0e01-\u0e3a\u0e40-\u0e7f]")
ask = lambda path, body=None: json.loads(urlopen(Request(data + path, data=json.dumps(body).encode() if body else None)).read())
rows = lambda kind: [r for r in ask("/test/rows") if r["t"] == kind]


def check(engine, size):
    base = subprocess.Popen(["node", "tests/supabase.mjs", str(DATA), site], stdout=subprocess.PIPE, text=True)
    assert base.stdout.readline().strip() == "ready"
    b = engine.launch(); errors = []; asked = []
    try:
        def device(lang="en-US", path="/app"):
            c = b.new_context(locale=lang, viewport=dict(width=size[0], height=size[1]), reduced_motion="reduce"); p = c.new_page()
            p.on("pageerror", lambda e: errors.append(str(e))); c.on("request", lambda r: asked.append(r.url))
            p.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and "ERR_INTERNET" not in m.text and not m.text.startswith("INFO: Created TensorFlow") and errors.append(m.text))
            p.goto(site + path, wait_until="networkidle"); return c, p
        do = lambda p, key: p.locator(f'[data-do="{key}"]:visible').last.click()
        said = lambda p, words: expect(p.locator("#msg, #notice").filter(has_text=words)).to_have_count(1)
        def sent(p, n):
            for _ in range(50):
                if len(rows("workout")) == n: return
                p.wait_for_timeout(200)
            raise AssertionError((n, ask("/test/rows"), p.evaluate("[document.querySelector('#syncState')?.textContent, JSON.stringify(localStorage)]")))
        def seen(p, name):
            """Nothing hangs over the edge, nothing is left in Thai."""
            wide = p.evaluate("[...document.querySelectorAll('#scroll,main,dialog[open],dialog[open] button')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.textContent.slice(0,40))")
            assert not wide, (name, wide); left = thai.search(p.locator("dialog[open]").inner_text().replace("ภาษาไทย", "") if p.locator("dialog[open]").count() else p.inner_text("main")); assert not left, (name, left)
            p.screenshot(path=runs / f"cloud-{size[0]}-{name}.png")
        def code(p, address):
            p.check("#syncConsent"); p.fill("#signEmail", address); p.locator("#signInForm button.primary").click()
            p.fill("#signCode", "999999"); p.locator("#codeForm button").click(); said(p, "wrong or has expired")
            p.fill("#signCode", "123456"); p.locator("#codeForm button").click()
        def lift(p, reps):
            do(p, "nav:0"); p.locator('[data-do="day:0"]').click(); do(p, "start"); do(p, "begin"); do(p, "ready"); p.fill("#reps", reps); p.fill("#kg", "10"); p.locator("[form=setForm]").click(); expect(p.locator("h1")).to_have_text("Rest"); do(p, "finish"); do(p, "complete"); do(p, "nav:0")

        # A guest. Nothing is asked of the database before signing in.
        ca, a = device(); do(a, "skipSetup"); lift(a, "8")
        assert not any(u.startswith(data) for u in asked), "a guest's page called the database"
        # What Free leaves out, and what it keeps.
        do(a, "nav:1"); do(a, "selectWeek:2"); do(a, "planDay:0"); do(a, "start"); expect(a.locator("dialog")).to_contain_text("Week 2 onward is part of Pro"); seen(a, "pro"); do(a, "close")
        do(a, "nav:2"); locked = a.evaluate("[...document.querySelectorAll('[data-do^=\"move:\"]')].map(e=>e.dataset.do.slice(5))"); assert len(set(locked)) == 84, len(set(locked))
        a.locator('[data-do="move:squat"]').first.click(); expect(a.locator("dialog")).to_contain_text("Goblet Squat"); do(a, "close")
        a.locator('[data-do="move:sumo"], [data-do="move:dip"], [data-do="move:bird"]').first.click(); expect(a.locator("dialog")).to_contain_text("84-move Pro library"); do(a, "close")
        do(a, "nav:3"); today = a.evaluate("(new Date().getDay()+6)%7"); a.locator(f'[data-do="menu:{(today + 1) % 7}"]').first.click(); expect(a.locator("dialog")).to_contain_text("Free shows today's meals"); do(a, "close")
        a.locator(f'[data-do="menu:{today}"]').first.click(); expect(a.locator("dialog[open]")).to_have_count(0)
        do(a, "nav:4"); expect(a.locator("#trend svg.chart, #trend .chart")).to_have_count(0); a.locator('[data-do="upgrade:stats"]').click(); expect(a.locator("dialog")).to_contain_text("stays free to view and export"); do(a, "close")
        a.locator('[data-do="profile"]:visible').first.click(); do(a, "data")
        with a.expect_download() as file: do(a, "export")
        assert len(json.loads(Path(file.value.path()).read_text())["log"]) == 1; do(a, "close")
        # Three photo scans a week and three camera sets. The sample pictures do not count.
        used = lambda: a.evaluate("JSON.parse(localStorage.getItem('athlete-lab-used')||'{}')")
        do(a, "nav:3"); a.locator('[data-do^="image:"]:visible').first.click(); a.set_input_files("#matchFile", "assets/photos/" + sorted(x.name for x in Path("assets/photos").glob("*.webp"))[0]); a.locator("#matches button").first.wait_for(timeout=60000); assert used()["scans"] == 1, used()
        a.evaluate("localStorage.setItem('athlete-lab-used', JSON.stringify({...JSON.parse(localStorage.getItem('athlete-lab-used')), scans: 3, camera: 3}))")
        a.set_input_files("#matchFile", "assets/photos/" + sorted(x.name for x in Path("assets/photos").glob("*.webp"))[0]); expect(a.locator("dialog")).to_contain_text("this week's 3 free photo scans"); do(a, "close")
        do(a, "nav:2"); a.locator('[data-do="move:squat"]').first.click(); do(a, "scan:squat"); do(a, "camera"); expect(a.locator("dialog")).to_contain_text("your 3 free camera sets"); do(a, "close")
        # Sign in with the code from the email. Without Pro the log stays here.
        a.locator('[data-do="profile"]:visible').first.click(); do(a, "account"); seen(a, "signin"); code(a, "ann@example.com")
        expect(a.locator("#syncState")).to_contain_text("part of Pro"); expect(a.locator("dialog")).to_contain_text("ann@example.com"); seen(a, "free"); assert not ask("/test/rows")
        # The browser cannot give itself Pro.
        me = a.evaluate("JSON.parse(localStorage.getItem('athlete-lab-who')).id")
        forged = a.evaluate("""async ([url, id]) => { const t = JSON.parse(localStorage.getItem('athlete-lab-account')).access_token; const r = await fetch(url + '/rest/v1/subscriptions', {method:'POST', headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'}, body: JSON.stringify({provider:'x',provider_id:'1',user_id:id,plan:'lifetime',status:'paid',event_at:'2027-01-01T00:00:00Z'})}); return r.status }""", [data, me]); assert forged == 403, forged
        # Buy, come back, and the log goes up.
        do(a, "upgrade"); seen(a, "plans"); ca.route("https://shop.example.com/**", lambda r: r.fulfill(body="shop"))
        with ca.expect_page() as shown: do(a, "buy:yearly")
        shown.value.wait_for_load_state(); assert shown.value.url == shop + "y?checkout%5Bcustom%5D%5Buser_id%5D=" + me, shown.value.url; shown.value.close()
        do(a, "checkPro"); said(a, "No payment seen yet")
        assert ask("/test/buy", {"id": me, "status": "active", "when": "2027-01-01T00:00:00Z"}) == "saved"
        do(a, "checkPro"); said(a, "Pro is on"); expect(a.locator("dialog[open]")).to_have_count(0)
        sent(a, 1); assert rows("workout")[0]["data"]["sets"][0]["reps"] == 8
        do(a, "nav:1"); do(a, "selectWeek:2"); do(a, "planDay:0"); do(a, "start"); expect(a.locator('[data-do="begin"]')).to_be_visible(); do(a, "close")
        # A second device, signed in with Google from the first-visit page, in Thai.
        cb, p2 = device("th-TH", "/app-th"); do(p2, "skipSetup"); p2.locator('[data-do="profile"]:visible').first.click(); do(p2, "account"); do(p2, "google"); said(p2, "เปิดสวิตช์ยินยอมก่อนเข้าบัญชี"); assert "code=" not in p2.url
        p2.check("#syncConsent"); do(p2, "google"); expect(p2.locator("dialog")).to_contain_text("ann@example.com", timeout=15000); expect(p2.locator("#syncState")).to_have_text(re.compile("ซิงค์ครบแล้ว|Everything is synced"), timeout=15000)
        assert "code=" not in p2.url; seen_id = p2.evaluate("JSON.parse(localStorage.getItem('athlete-lab-who')).id"); assert seen_id == me; do(p2, "close"); do(p2, "nav:4"); expect(p2.locator("main")).to_contain_text("Goblet Squat")
        # Offline: still Pro, the change waits and says so, a restart keeps it, and it goes up with the connection.
        expect(p2.locator(".connection")).to_contain_text(re.compile("ออฟไลน์ได้|offline"), timeout=60000); cb.set_offline(True)
        if engine.name == "chromium": p2.reload()
        lift(p2, "11"); p2.locator('[data-do="profile"]:visible').first.click(); do(p2, "account"); do(p2, "syncNow"); expect(p2.locator("#syncState")).to_contain_text("1"); assert len(rows("workout")) == 1
        cb.set_offline(False); expect(p2.locator("#syncState")).to_have_text(re.compile("ซิงค์ครบแล้ว|Everything is synced"), timeout=15000); assert len(rows("workout")) == 2
        a.locator('[data-do="profile"]:visible').first.click(); do(a, "account"); do(a, "syncNow"); expect(a.locator("#syncState")).to_have_text("Everything is synced"); seen(a, "synced"); do(a, "close"); do(a, "nav:4"); expect(a.locator("main")).to_contain_text("2 ")
        assert a.evaluate("new Promise(r=>{const q=indexedDB.open('pete-athlete-lab-v1');q.onsuccess=()=>{const g=q.result.transaction('state').objectStore('state').getAll();g.onsuccess=()=>{r(JSON.stringify(g.result));q.result.close()}}})").count('"end"') >= 2
        # Someone else signs in on the same device: nothing of Ann's is sent without asking.
        a.locator('[data-do="profile"]:visible').first.click(); do(a, "account"); do(a, "signOut"); a.locator('[data-do="profile"]:visible').first.click(); do(a, "account"); code(a, "bob@example.com")
        expect(a.locator("dialog")).to_contain_text("synced with another account"); seen(a, "other"); a.wait_for_timeout(1500); assert all(r["email"] == "ann@example.com" for r in ask("/test/rows")); do(a, "signOut")
        # Pro ends: sync stops, the log stays.
        ask("/test/buy", {"id": me, "status": "expired", "when": "2027-06-01T00:00:00Z"}); do(p2, "syncNow"); expect(p2.locator("#syncState")).to_contain_text("Pro"); expect(p2.locator('[data-do="upgrade"]')).to_be_visible()
        # Delete the account: every row goes, this device keeps its log.
        do(p2, "dropAccount"); do(p2, "doDropAccount"); expect(p2.locator("dialog[open]")).to_have_count(0); assert not ask("/test/rows"); do(p2, "nav:4"); expect(p2.locator("main")).to_contain_text("Goblet Squat"); p2.reload(); do(p2, "nav:4"); expect(p2.locator("main")).to_contain_text("Goblet Squat")
        assert not errors, errors
        # The front page shows the prices as buyable.
        front = b.new_page(); front.goto(site + "/"); expect(front.locator("[data-selling]").first).to_be_visible(); expect(front.locator("[data-soon]").first).to_be_hidden()
        print("PASS", engine.name, size, flush=True)
    finally:
        b.close(); base.terminate(); base.wait()


with sync_playwright() as pw:
    for engine, size in ((pw.chromium, (1440, 900)), (pw.webkit, (390, 844))): check(engine, size)
host.shutdown()
