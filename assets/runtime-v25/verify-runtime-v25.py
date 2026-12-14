"""Independent numeric signal checks for Godot, Panda3D/OpenAL and Chromium.

Run with Python 3.10+, panda3d and playwright in a dedicated environment.
Specify --chromium for Playwright to use an existing compatible browser.
"""
import argparse
import array
import base64
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import wave

ROOT = Path(__file__).resolve().parent
MANIFEST = "runtime-cues-v25.json"

# Independent oracle. No self-fulfilling pass loop from the fixture's expected field.
ORACLE = [
    [200,"whoosh","whoosh","left"], [920,"hit","hit","right"],
    [1460,"hit","hit","left"], [1930,"hit","hit","left"],
    [2460,"block","block_fallback","right"], [3950,"block","block","right"],
    [5060,"ui_confirm","ui_confirm","center"],
]
SILENT = [[520,190],[2990,280],[3600,220],[4540,300],[5820,250]]


def need(ok, why):
    if not ok:
        raise RuntimeError(why)


def exec_cmd(cmd, root, env):
    c = subprocess.run(cmd, cwd=root, env=env, text=True, encoding="utf-8", errors="replace",
                       timeout=35, capture_output=True)
    need(c.returncode == 0 and "SCRIPT ERROR:" not in c.stderr and "ERROR:" not in c.stderr,
         c.stdout + c.stderr)
    return c.stdout


def accepted(text):
    rows = [s.split("=",1)[1] for s in text.splitlines() if s.startswith("ACCEPTED=")]
    need(len(rows) == 1, f"Missing or duplicate output: {text}")
    return json.loads(rows[0])


def samples(file, channels):
    with wave.open(str(file), "rb") as w:
        need((w.getnchannels(),w.getsampwidth(),w.getframerate()) == (channels,2,48000),
             f"Bad PCM format: {file}")
        data = array.array("h",w.readframes(w.getnframes()))
    if sys.byteorder != "little":
        data.byteswap()
    return data


def envelopes(x):
    return [math.sqrt(sum(i*i for i in x[k:k+480])) for k in range(0,len(x),480)]


def match(a,b):
    n = math.sqrt(sum(i*i for i in a) * sum(i*i for i in b))
    return sum(i*j for i,j in zip(a,b))/n if n>0 else 0.0


def inspect(variant, wav, rows, refs):
    wanted = [list(e) for e in ORACLE]
    if variant == "file_absent":
        wanted[5][2] = "block_fallback"
    need(rows == wanted, f"Unexpected route: {rows}")
    mix = samples(wav, 2)
    n = len(mix)//2
    need(6.1 * 48000 <= n <= 6.8 * 48000, f"Bad frame count: {n}")
    peak = max(map(abs,mix))
    need(50 < peak < 32767,f"No signal or clipped: {peak}")
    left, right = mix[::2], mix[1::2]
    env = envelopes([l+r for l,r in zip(left,right)])
    checks = []
    for at, cue, asset, side in wanted:
        ref = refs[asset]
        score = max(match(ref,env[i:i+len(ref)]) for i in range(at//10-12,at//10+13))
        a,b = (at-65)*48,(at+380)*48
        l,r = (sum(i*i for i in ch[a:b]) for ch in (left,right))
        need(l+r>10**6,f"No signal at {cue}:{at}")
        balance = (r-l)/(r+l)
        need(score>=.78,f"Wrong envelope at {cue}:{at}: {score}")
        need({"left":balance<-.1,"right":balance>.1,"center":abs(balance)<.05}[side],
             f"Wrong route at {cue}:{at}: {balance}")
        checks.append({"atMs":at,"asset":asset,"side":side,"balance":round(balance,3),"shape":round(score,3)})
    peaks = []
    for at, span in SILENT:
        a,b = at*96,(at+span)*96
        p=max(map(abs,mix[a:b]))
        need(p <= 5,f"Non-silent suppress window at {at}: {p}")
        peaks.append({"atMs":at,"durationMs":span,"peakPcm16":p})
    return {"accepted": rows,"pcmFrames":n,"peakDbfs":round(20*math.log10(peak/32768),2),
            "shapesAndSides":checks,"silentWindows":peaks}


def browser(root, out, chromium, normal):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        opt={"headless":True,"args":["--no-sandbox","--disable-dev-shm-usage","--mute-audio"]}
        if chromium:
            opt["executable_path"] = str(chromium)
        b = pw.chromium.launch(**opt)
        p = b.new_page(viewport={"width":390,"height":800})
        p.goto((root/"audition-v25.html").as_uri())
        result = p.evaluate("""async ()=>{
          const {accepted,wav}=await SignalRuntime25.offline(FIXTURE,SAMPLES);
          let s="";for(let i=0;i<wav.length;i+=16384)s+=String.fromCharCode(...wav.subarray(i,i+16384));
          return {accepted,wav:btoa(s)};
        }""")
        need(p.evaluate("document.documentElement.scrollWidth<=window.innerWidth"),"Mobile preview overflows")
        if normal:
            p.get_by_role("button",name="Putar skenario").click()
            p.wait_for_function("document.getElementById('status').textContent.startsWith('Diputar')",timeout=6500)
            need(p.locator("tbody tr").count() == 7,"Missing timeline rows")
            p.get_by_role("button",name="Stop",exact=True).click()
            p.wait_for_function("document.getElementById('status').textContent === 'Dihentikan.'",timeout=6500)
            with p.expect_download() as download:
                p.get_by_role("button",name="Simpan WAV uji").click()
            download.value.save_as(out.with_name("browser-download.wav"))
        out.write_bytes(base64.b64decode(result["wav"],validate=True))
        version = b.version
        b.close()
    return version,result["accepted"]


def scenario(root, folder, o, refs, variant):
    g, p, w = [folder/f"{f}.wav" for f in ("godot","panda3d","chromium")]
    conf = folder/"alsoft.conf"
    conf.write_text("drivers=wave\nfrequency=48000\nsample-type=int16\nchannels=stereo\n"
                    f"[wave]\nfile={p.as_posix()}\n","utf-8")
    env={**os.environ,"GODOT_SILENCE_ROOT_WARNING":"1"}
    for kind in ("DATA","CONFIG","CACHE"):
        env[f"XDG_{kind}_HOME"]=str(folder)
    v_g=exec_cmd([o.godot,"--version"],root,env).strip()
    g_rows=accepted(exec_cmd([o.godot,"--headless","--path",str(root),"--","--capture",str(g)],root,env))
    v_p=exec_cmd([sys.executable,"-c","import panda3d as p; print(p.__version__)"],root,env).strip()
    p_rows=accepted(exec_cmd([sys.executable,str(root/"panda-runtime-v25.py")],root,
                             {**env,"ALSOFT_CONF":str(conf),"ALSOFT_DRIVERS":"wave"}))
    v_w,w_rows=browser(root,w,o.chromium,variant=="normal")
    if variant=="normal":
        # Same Web Audio mix from the preview's public export control.
        need(w.read_bytes()==(folder/"browser-download.wav").read_bytes(),"Download differs from reference render")
    return {engine:{"version":version,**inspect(variant,value,rows,refs)}
            for engine,version,value,rows in [
                ("godot",v_g,g,g_rows), ("panda3d",v_p,p,p_rows),("chromiumWebAudio",v_w,w,w_rows)]}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--godot",default="godot")
    parser.add_argument("--chromium",type=lambda x:Path(x).resolve())
    parser.add_argument("--save",type=lambda x:Path(x).resolve(),help="New directory; do not overwrite evidence")
    o=parser.parse_args()
    d=json.loads((ROOT/MANIFEST).read_text("utf-8"))
    f=d["runtimeFixture"]
    need(f["expected"] == ORACLE and f["silent"] == SILENT and len(f["events"]) == 20,"Unexpected fixture")
    refs={k:envelopes(samples(ROOT/a["file"],1)) for k,a in f["assets"].items()}
    files=[ROOT/a["file"] for a in f["assets"].values()] + [ROOT/p for p in (
        MANIFEST,"audition-v25.html","runtime-v25.gd","runtime-v25.tscn","project.godot",
        "panda-runtime-v25.py","web-runtime-v25.js","build-web-v25.py","verify-runtime-v25.py")]
    report = {"scope":"Engine/backend PCM renders, no human listening, physical speaker or latency",
              "events":len(f["events"]),"hashes":{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files},
              "variants":{}}
    with tempfile.TemporaryDirectory(prefix="signal-yard-v25-") as tmp:
        tmp=Path(tmp).resolve()
        normal=tmp/"normal"; normal.mkdir()
        report["variants"]["normal"]=scenario(ROOT,normal,o,refs,"normal")
        fault=tmp/"fault-fixture"
        fault.mkdir()
        (fault/"wav").mkdir()
        critical_file=f["assets"]["block"]["file"]
        # A deliberately absent WAV, not a simulated loader return code.
        for p in ROOT.iterdir():
            if p.is_file() and p.name not in ("audition-v25.html","verification-v25.json"):
                shutil.copyfile(p,fault/p.name)
        for p in f["assets"].values():
            if p["file"] != critical_file:
                shutil.copyfile(ROOT/p["file"],fault/p["file"])
        d["runtimeFixture"]["expected"][5][2]="block_fallback"
        (fault/MANIFEST).write_text(json.dumps(d),"utf-8")
        env = {**os.environ,"PYTHONDONTWRITEBYTECODE":"1"}
        exec_cmd([sys.executable,str(fault/"build-web-v25.py"),str(fault/"audition-v25.html")],fault,env)
        missing=tmp/"file_absent"; missing.mkdir()
        report["variants"]["file_absent"]=scenario(fault,missing,o,refs,"file_absent")
        s=json.dumps(report,indent=2,ensure_ascii=False)+"\n"
        if o.save:
            o.save.mkdir(parents=True,exist_ok=False)
            for label in ("normal","file_absent"):
                out=o.save/label
                out.mkdir()
                for p in (tmp/label).glob("*.wav"):
                    shutil.copyfile(p,out/p.name)
            (o.save/"report.json").write_text(s,"utf-8")
        print(s)


if __name__=="__main__":
    main()
