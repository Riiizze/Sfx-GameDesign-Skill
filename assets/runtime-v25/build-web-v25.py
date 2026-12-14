"""Make a self-contained file for local browser preview; never overwrites files."""
import argparse
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BOTTOM = """
<main>
<header><span>OFFLINE · AUDIO RUNTIME QA</span><h1>Signal Yard</h1>
<p>Dua sasaran, satu jalur audio. Bandingkan gerak, hasil sah, fallback, dan UI saat mute.</p></header>
<div class="controls"><button type="button" id="play">Putar skenario</button>
<button type="button" id="stop" disabled>Stop</button>
<button type="button" id="wav">Simpan WAV uji</button></div>
<p id="status" role="status" aria-live="polite">Mulai dari volume rendah. Skenario berjalan 6,3 detik.</p>
<table><thead><tr><th>Waktu</th><th>Cue</th><th>Aset</th><th>Posisi</th></tr></thead><tbody id="rows"></tbody></table>
<small>Pulse dekoratif dan prediksi tidak berbunyi. Ketika UI di-mute, kontak yang sah di dunia tetap terdengar. Tabel menampilkan route yang direncanakan, bukan pengukuran fisik.</small>
</main>
<script>
let active = null, timer = null;
const byId = id=>document.getElementById(id);
function show(rows) {
  const body = byId("rows");
  body.replaceChildren();
  for(const row of rows) {
    const tr = document.createElement("tr");
    for(const [n,v] of row.entries()) {
      const td = document.createElement("td");
      td.textContent = n===0?(v/1000).toFixed(2)+" s":v;
      tr.append(td);
    }
    body.append(tr);
  }
}
async function stop() {
  clearTimeout(timer);
  if(active) {const ctx=active;active=null;await ctx.close();}
  byId("play").disabled=false;
  byId("stop").disabled=true;
}
byId("stop").onclick = async()=>{await stop();byId("status").textContent="Dihentikan.";};
byId("play").onclick=async()=>{
  byId("play").disabled=true;
  const ctx=new AudioContext({sampleRate:48000});
  active=ctx;
  try {
    await ctx.resume();
    const rows=await SignalRuntime25.schedule(ctx,FIXTURE,SAMPLES,0);
    if(ctx!==active) return;
    show(rows);
    byId("status").textContent="Diputar · 7 cue dijadwalkan";
    byId("stop").disabled=false;
    timer=setTimeout(async()=>{await stop();byId("status").textContent="Putaran selesai.";},FIXTURE.runtimeFixture.endMs+180);
  } catch(e) {
    byId("status").textContent="Tidak dapat diputar: "+e.message;
    await stop();
  }
};
byId("wav").onclick=async()=>{
  byId("wav").disabled=true;
  try {
    const {accepted,wav}=await SignalRuntime25.offline(FIXTURE,SAMPLES);
    show(accepted);
    const url=URL.createObjectURL(new Blob([wav],{type:"audio/wav"}));
    const link=document.createElement("a");link.href=url;link.download="signal-yard-v25.wav";
    link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
    byId("status").textContent="WAV stereo 48 kHz selesai dirender.";
  } catch(e){byId("status").textContent="Render gagal: "+e.message;}
  finally{byId("wav").disabled=false;}
};
</script>
"""


def build(dest):
    doc = json.loads((ROOT / "runtime-cues-v25.json").read_text("utf-8"))
    clips = {}
    for a in doc["runtimeFixture"]["assets"].values():
        path = (ROOT / a["file"]).resolve()
        if path.parent != ROOT / "wav" or path.suffix != ".wav":
            raise ValueError("Invalid relative WAV path")
        if path.is_file():
            clips[a["file"]] = base64.b64encode(path.read_bytes()).decode("ascii")
    top = """<!doctype html>
<html lang="id"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Signal Yard · Runtime Audio QA</title>
<style>
:root{color-scheme:dark;font:16px system-ui,sans-serif;color:#e4f4ff;background:#0b1320}
body{margin:0}main{width:min(92%,720px);margin:28px auto}
header{border-bottom:1px solid #34485e;padding-bottom:10px}
header>span,small{color:#a8c4d7}h1{font-size:clamp(2rem,8vw,3.6rem);margin:8px 0;color:#6affc6}
.controls{display:flex;flex-wrap:wrap;gap:9px;margin:16px 0}
button{min-height:48px;padding:8px 14px;border-radius:10px;color:#f6f9ff;background:#1b4152;border:1px solid #4e7380;font:inherit}
button:disabled{opacity:.6}table{width:100%;text-align:left;border-spacing:0;margin:12px 0;font-size:.9rem}
th,td{padding:7px 3px;border-bottom:1px solid #283c50;overflow-wrap:anywhere}
</style>
"""
    # Never allow data to close its embedding script tag.
    safe = lambda x: json.dumps(x, ensure_ascii=True, separators=(",",":")).replace("<", "\\u003c")
    with dest.open("x", encoding="utf-8") as out:
        out.write(top + "<script>const FIXTURE=" + safe(doc) + ";const SAMPLES=" + safe(clips) + ";\n")
        out.write((ROOT / "web-runtime-v25.js").read_text("utf-8"))
        out.write("</script>" + BOTTOM + "</html>\n")


if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("output", type=Path)
    build(p.parse_args().output)
