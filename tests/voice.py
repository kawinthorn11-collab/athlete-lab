"""Exercise real browser audio, using only an empty, temporary app profile."""

from pathlib import Path
from helpers import TH, known
from os import getenv
from time import monotonic
from playwright.sync_api import sync_playwright, expect

base = getenv("LAB_URL", "http://127.0.0.1:5127/athlete-lab/")
assert base in {
    "http://127.0.0.1:5127/athlete-lab/",
    "https://kawinthorn11-collab.github.io/athlete-lab/",
}
out = Path(".local/runs")
out.mkdir(parents=True, exist_ok=True)

# Observe browser events and forward original calls without faking play or speech.
instrument = """
window.plays=[];
const original=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){
 window.lastPlayer=this
 const event={rate:this.playbackRate,src:this.src.slice(0,5)}
 window.plays.push(event);
 this.addEventListener('playing',()=>event.started=true,{once:true});
 this.addEventListener('ended',()=>event.ended=true,{once:true});
 return original.call(this)
}
"""
instrument_tts = """()=>{
 window.systemSpeech=window.speechSynthesis;
 const nativeSpeak=speechSynthesis.speak.bind(speechSynthesis);
 speechSynthesis.speak=(cue)=>{
  window.speechResult='requested'
  cue.addEventListener('end',()=>window.speechResult='ended')
  cue.addEventListener('error',e=>window.speechResult=e.error)
  return nativeSpeak(cue)
 }
}
"""

with sync_playwright() as pw:
    for engine, width, height in [(pw.webkit, 390, 844), (pw.chromium, 1440, 960)]:
        browser = engine.launch(headless=True)
        context = browser.new_context(
            viewport=dict(width=width, height=height),
            is_mobile=width < 500,
            has_touch=width < 500,
            locale="th-TH",
        )
        errors = []
        remote = []
        context.on(
            "request",
            lambda r: (
                remote.append(r.url)
                if r.url.startswith("http")
                and (not r.url.startswith(base) or "?" in r.url or r.method != "GET")
                else None
            ),
        )
        p = context.new_page()
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on(
            "console",
            lambda m: errors.append(m.text[:250]) if m.type == "error" else None,
        )
        p.add_init_script(instrument)
        p.set_default_timeout(9000)
        get = p.locator

        def click(key):
            get('[data-do="' + key + '"]').first.click()

        def until(condition, seconds=10):
            end = monotonic() + seconds
            while monotonic() < end:
                if p.evaluate(condition):
                    return
                p.wait_for_timeout(80)
            raise AssertionError(
                [
                    condition,
                    p.evaluate("window.plays"),
                    p.evaluate("window.speechResult"),
                    errors,
                ]
            )

        print(engine.name, width, base, flush=True)
        known(p); p.goto(base + TH, wait_until="networkidle", timeout=90000)
        expect(get(".connection")).to_contain_text("ออฟไลน์ได้", timeout=90000)
        click("voice")
        expect(get("#chosen")).to_have_value("studio-us")
        expect(get("#coachEnabled")).not_to_be_checked()
        get("#rate").select_option("1.1")
        click("testVoice")
        until("window.plays[0]?.started")
        assert p.evaluate(
            'window.plays[0].src==="blob:" && Math.abs(window.plays[0].rate-1.1)<.001'
        )
        until("window.plays[0]?.ended")
        n = get("#chosen option").count() - 1
        print("intro through ended, speed 1.1, local TTS options", n, flush=True)
        p.evaluate("document.fonts.ready.then(()=>true)")
        p.screenshot(
            path=out / f"{engine.name}-{width}-coach.png", animations="disabled"
        )
        if n:
            p.evaluate(instrument_tts)
            get("#chosen").select_option("0")
            expect(get("#chosen")).to_have_value("0")
            click("testVoice")
            print(
                "Speech API",
                p.evaluate(
                    "()=>[window.speechResult,window.speechSynthesis?.speaking,document.querySelector('#msg').textContent,document.querySelector('#chosen').selectedOptions[0].textContent]"
                ),
            )
            until("window.speechResult==='ended'", 18)
            print("native local TTS ended", flush=True)
            get("#chosen").select_option("studio-us")
        click("testVoice")
        until("window.plays[1]?.started")
        click("stopVoice")
        until("window.lastPlayer.paused")
        get("#coachEnabled").check()
        click("saveVoice")
        expect(get("dialog")).not_to_be_visible()
        if engine.name == "chromium":
            context.set_offline(True)
        p.reload(wait_until="networkidle")
        click("voice")
        expect(get("#coachEnabled")).to_be_checked()
        expect(get("#rate")).to_have_value("1.1")
        expect(get("#chosen")).to_have_value("studio-us")
        click("close")
        decoded = p.evaluate(
            """async()=>{
    const data=await (await fetch('./coach.json')).json();
    const ctx=new OfflineAudioContext(1,44100,44100)
    const stats=[]
    for(const [id,clip] of Object.entries(data)){
      const buffer=await ctx.decodeAudioData(Uint8Array.from(atob(clip),c=>c.charCodeAt(0)).buffer)
      const pcm=buffer.getChannelData(0)
      const rms=Math.sqrt(pcm.reduce((s,x)=>s+x*x,0)/pcm.length)
      stats.push([id,buffer.duration,rms])
    }
    return stats
  }"""
        )
        assert len(decoded) == 184 and all(
            1.2 < t < 8 and 0.02 < rms < 0.5 for _, t, rms in decoded
        ), decoded
        click("day:0")
        click("start")
        click("begin")
        until("window.plays[0]?.started")
        click("pause")
        until("window.lastPlayer.paused")
        click("pause")
        click("speak:warm")
        until("window.plays[1]?.started")
        click("ready")
        until("window.plays[2]?.started")
        click("speak:squat")
        until("window.plays[3]?.started")
        for step in range(5):
            click("skip")
            click("confirmSkip")
            until(f"window.plays[{step+4}]?.started")
        expect(get("h1")).to_contain_text("Cool down")
        click("speak:cool")
        until("window.plays[9]?.started")
        until("window.plays.at(-1)?.ended")
        assert p.evaluate(
            'window.plays.every(x=>Math.abs(x.rate-1.1)<.001 && x.src==="blob:")'
        )
        assert not remote and not errors, (remote, errors)
        print(
            "PASS decoded 184 non-silent clips, stop, save, reload, warm-up, pause, exercise, replay and cooldown",
            flush=True,
        )
        browser.close()
