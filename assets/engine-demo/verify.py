"""Check routing and actual mixes in Godot and Panda3D without a speaker.
Requires both engines, CPython 3.10+, OpenAL Soft with the wave backend.
Run: python verify.py [--save path/to/new/folder] [--godot godot4]
"""
import argparse
import array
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
# These are the independent expected observations, not scheduling instructions.
CHECKS = [(180, "whoosh", "L"), (750, "hit", "R"), (1350, "block", "R"),
          (2000, "hit", "R"), (2630, "ui_confirm", "center")]


def require(ok, detail):
    if not ok:
        raise RuntimeError(detail)


def run(cmd, env):
    p = subprocess.run(cmd, cwd=ROOT, env=env, timeout=40, check=False,
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    if p.returncode or "SCRIPT ERROR:" in p.stderr or "ERROR:" in p.stderr:
        raise RuntimeError(p.stdout + p.stderr)
    return p.stdout.splitlines()


def field(lines, label):
    values = [line[len(label):] for line in lines if line.startswith(label)]
    require(len(values) == 1, f"{label} missing or repeated: {lines}")
    return values[0]


def samples(path, channels):
    with wave.open(str(path), "rb") as src:
        require((src.getsampwidth(), src.getframerate(), src.getnchannels()) ==
                (2, 48000, channels), "Expected 16-bit/48 kHz capture: " + path.name)
        data = array.array("h", src.readframes(src.getnframes()))
    if sys.byteorder != "little":
        data.byteswap()
    return data


def envelope(data):
    # Ten milliseconds per bin, over the measured mix, not the scheduled callbacks.
    return [math.sqrt(sum(x * x for x in data[i:i+480])) for i in range(0, len(data), 480)]


def cosine(x, y):
    den = math.sqrt(sum(a*a for a in x) * sum(b*b for b in y))
    return sum(a*b for a, b in zip(x, y)) / den if den else 0.0


def inspect_mix(path, logs, refs):
    ids = json.loads(field(logs, "ACCEPTED="))
    require(ids == [c[1] for c in CHECKS], f"Unexpected accepted IDs: {ids}")
    mix = samples(path, 2)
    require(len(mix) >= 3.2 * 96000, "Capture too short")
    peak = max(map(abs, mix))
    require(32 < peak < 32767, f"Silent or clipped mix: {peak}")
    left, right = mix[0::2], mix[1::2]
    env = envelope([a + b for a, b in zip(left, right)])
    results = []
    for ms, name, side in CHECKS:
        # Check source shape, allowing driver buffering and process scheduling jitter.
        ref = refs[name]
        score = max(cosine(ref, env[i:i+len(ref)]) for i in range(ms // 10 - 14, ms // 10 + 15))
        a, b = (ms-110) * 48, (ms+360) * 48
        l = sum(x*x for x in left[a:b])
        r = sum(x*x for x in right[a:b])
        require(l + r > 10**6, f"No signal around {ms} ms")
        balance = (r-l) / (r+l)
        require(score >= .70, f"Poor envelope match at {ms} ms: {score}")
        require({"L": balance < -.1, "R": balance > .1, "center": abs(balance) < .05}[side],
                f"Wrong spatial route at {ms} ms: {balance}")
        results.append({"cue": name, "expectedAtMs": ms, "side": side,
                        "balance": round(balance, 3), "envelopeSimilarity": round(score, 3)})
    return {"accepted": ids, "capturedFrames": len(left), "samplePeakDbfs":
            round(20 * math.log10(peak / 32768), 2), "checks": results}


def verify(godot, folder):
    import panda3d
    sheet = json.loads((ROOT / "cues.json").read_text("utf-8"))
    require(len(sheet["scenario"]) == 8 and len(sheet["cues"]) == 4, "Unexpected fixture")
    refs, hashes = {}, {}
    for c in sheet["cues"]:
        rel = c["variants"][0]["file"]
        f = (ROOT / rel).resolve()
        require(f.parent == ROOT / "wav" and f.suffix == ".wav", "Invalid WAV path")
        refs[c["id"]] = envelope(samples(f, 1))
        hashes[rel] = hashlib.sha256(f.read_bytes()).hexdigest()
    for f in ["cues.json", "demo.gd", "panda_demo.py", "project.godot", "main.tscn"]:
        hashes[f] = hashlib.sha256((ROOT / f).read_bytes()).hexdigest()
    # Isolate all user data in disposable test storage. Do not open a user's game.
    env = {**os.environ, "XDG_DATA_HOME": str(folder), "XDG_CONFIG_HOME": str(folder),
           "XDG_CACHE_HOME": str(folder), "GODOT_SILENCE_ROOT_WARNING": "1"}
    version = run([godot, "--version"], env)[0]
    log_g = run([godot, "--headless", "--path", str(ROOT), "--", "--capture",
                 (folder / "godot.wav").as_posix()], env)
    cap = Path(field(log_g, "CAPTURE="))
    require(cap.is_file() and cap == folder / "godot.wav", "Missing Godot WAV")
    log_a = folder / "panda.wav"
    conf = folder / "alsoft.conf"
    conf.write_text("drivers = wave\nfrequency = 48000\nsample-type = int16\n"
                    f"channels = stereo\n[wave]\nfile = {log_a.as_posix()}\n", "utf-8")
    log_p = run([sys.executable, str(ROOT / "panda_demo.py")],
                {**env, "ALSOFT_CONF": str(conf), "ALSOFT_DRIVERS": "wave"})
    require(log_a.exists(), "The installed OpenAL Soft lacks the wave file backend")
    return {"scope": "Headless engine audio mixes; no physical device, listening, or latency claim",
            "inputEvents": 8, "sha256": hashes,
            "godot": {"version": version, **inspect_mix(cap, log_g, refs)},
            "panda3d": {"version": panda3d.__version__, **inspect_mix(log_a, log_p, refs)}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--godot", default="godot")
    parser.add_argument("--save", type=Path, help="New folder for captured mixes and report")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="signal-yard-") as d:
        d = str(Path(d).resolve())
        report = json.dumps(verify(args.godot, Path(d)), indent=2) + "\n"
        if args.save:
            args.save.mkdir(parents=True, exist_ok=False)
            for name in ("godot.wav", "panda.wav"):
                shutil.copyfile(Path(d) / name, args.save / name)
            (args.save / "verification.json").write_text(report, encoding="utf-8")
        print(report)
