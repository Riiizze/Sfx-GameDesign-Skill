"""Game SFX Design 4.0 — local video to editable sound effects."""
import argparse
import csv
import json
import math
from pathlib import Path
import subprocess
import sys

import numpy as np

from vfx_detect import STYLES, ROLES, detect
from vfx_media import ROOT, loudness, preview, run, tools, visual
from vfx_sound import load_foley, render


def save(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False)+"\n", encoding="utf-8")


def number(value, lower, upper, name):
    if type(value) not in (int, float) or not math.isfinite(value) or not lower <= value <= upper:
        raise ValueError(f"{name} harus {lower}–{upper}.")
    return value


def integer(value, name):
    if type(value) is not int or not 0 <= value < 2**32:
        raise ValueError(f"{name} harus integer 0–4294967295.")
    return value


def validate(plan, meta, new_seed=None):
    if (not isinstance(plan, dict) or type(plan.get("version")) is not int
            or plan["version"] != 1 or plan.get("style") not in STYLES):
        raise ValueError("Gunakan plan version 1, style "+", ".join(STYLES))
    seed = integer(new_seed if new_seed is not None else plan.get("seed", 415), "seed")
    # A replay must use the same origin. atMs is relative to the first selected video frame.
    for field in ("sourceStartUs", "durationUs"):
        if field in plan and plan[field] != meta[field]:
            raise ValueError("Segmen berbeda dari plan. Periksa --start dan --end.")
    events = plan.get("events")
    if not isinstance(events, list) or len(events) > 240:
        raise ValueError("Isi events harus berupa daftar maksimal 240 cue.")
    checked = dict(version=1, seed=seed, style=plan["style"], sourceStartUs=meta["sourceStartUs"],
                   durationUs=meta["durationUs"], intensity=number(plan.get("intensity", 1), .3, 1.6, "intensity"),
                   events=[])
    previous = -1
    for i, e in enumerate(events):
        if not isinstance(e, dict) or e.get("role") not in ROLES:
            raise ValueError("Gunakan role "+", ".join(ROLES))
        at = number(e.get("atMs"), 0, meta["durationUs"]/1000-5, "atMs")
        if at < previous:
            raise ValueError("Urutkan events berdasarkan atMs.")
        previous = at
        default_seed = (seed+104729*(i+1)) % 2**32
        item = dict(role=e["role"], atMs=at, durationMs=number(e.get("durationMs"), 45, 8000, "durationMs"),
                    strength=number(e.get("strength", 1.), .05, 1.5, "strength"),
                    seed=integer(default_seed if new_seed is not None else e.get("seed", default_seed), "event seed"))
        checked["events"].append(item)
    return checked


def parse():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("video", type=Path)
    cli.add_argument("--out", required=True, type=Path, help="New output folder")
    cli.add_argument("--start", type=float, default=0, help="Seconds on source video clock")
    cli.add_argument("--end", type=float, help="Exclusive, seconds")
    cli.add_argument("--crop", type=float, nargs=4, metavar=("X", "Y", "W", "H"), default=(0, 0, 1, 1),
                     help="Fractional analysis area, preview retains the full frame")
    cli.add_argument("--style", choices=("auto",)+STYLES, default=None)
    cli.add_argument("--intensity", type=float, help="0.3–1.6")
    cli.add_argument("--seed", type=int)
    cli.add_argument("--plan", type=Path, help="Use an edited plan instead of automatic events")
    cli.add_argument("--foley", type=Path, help="Optional licensed WAV library JSON keyed by role")
    cli.add_argument("--analyze-only", action="store_true")
    cli.add_argument("--audacity", action="store_true", help="Save AUP3 via an open, empty Audacity project")
    cli.add_argument("--ffmpeg-bin", help="Folder containing ffmpeg and ffprobe")
    return cli.parse_args()


def main(args):
    path = args.video.resolve(strict=True)
    if not path.is_file() or path.suffix.lower() not in (".mp4", ".webm", ".mkv", ".mov", ".m4v", ".avi"):
        raise ValueError("Pilih video lokal MP4, MOV, MKV, WebM, M4V atau AVI.")
    if args.analyze_only and args.audacity:
        raise ValueError("--audacity memerlukan render.")
    out = args.out.resolve()
    if out.exists():
        raise ValueError("Output sudah ada. Gunakan folder baru.")
    bins = tools(args.ffmpeg_bin)
    meta, times, frames = visual(bins, path, args.start, args.end, args.crop)
    auto, data = detect(times, frames, meta["durationUs"], args.style or "auto", 1.)
    plan = json.loads(args.plan.read_text(encoding="utf-8-sig")) if args.plan else auto
    if not isinstance(plan, dict):
        raise ValueError("Format plan harus berupa JSON object.")
    if args.style:
        plan["style"] = auto["style"]
    if args.intensity is not None:
        plan["intensity"] = args.intensity
    checked = validate(plan, meta, args.seed)
    library = load_foley(args.foley, ROLES)
    out.mkdir(parents=True, exist_ok=False)
    save(out/"analysis.json", dict(video=meta, estimatedStyle=auto["style"],
         basis="Visual changes only. No gameplay outcome or source audio inferred.",
         candidates=auto["events"]))
    with (out/"motion.csv").open("w", newline="", encoding="utf-8") as fp:
        writer = csv.writer(fp)
        writer.writerow(["frame", "sourceUs", "relativeUs", "luma", "chroma", "motion", "localMotion", "litFraction", "score"])
        for i, row in enumerate(data):
            writer.writerow([i, meta["sourceStartUs"]+times[i], times[i], *np.round(row, 5)])
    save(out/"plan.json", checked)
    report = dict(version="4.0.0", source=path.name, video=meta, eventSource="manual" if args.plan else "visual",
                  cueCount=len(checked["events"]), style=checked["style"], status="analysis",
                  ffmpeg=run([bins[0], "-version"]).stdout.decode(errors="replace").splitlines()[0])
    save(out/"report.json", report)
    if not args.analyze_only:
        if not checked["events"]:
            raise ValueError(f"Tidak ada perubahan visual yang meyakinkan. Isi {out/'plan.json'} dan render dengan --plan ke folder baru.")
        manifest, stats = render(checked, meta["durationUs"], out, library)
        save(out/"cues.json", manifest)
        qa = run(["node", str(ROOT/"scripts"/"check-cue-pack.mjs"), str(out/"cues.json"), "--rendered"])
        save(out/"cue-qa.json", json.loads(qa.stdout))
        stats.update(loudness(bins, out/"mix.wav"))
        result = preview(bins, path, out, meta, times)
        result.update(loudness(bins, out/"preview.mp4"))
        report.update(mix=stats, preview=result, status="rendered", audacity="LOF",
                      warnings=json.loads(qa.stdout)["warnings"])
        for name, meter in (("mix", stats), ("preview", result)):
            if meter["truePeakDbtp"] is not None and meter["truePeakDbtp"] > -1:
                report["warnings"].append(f"{name} near full scale, check true peak")
        save(out/"report.json", report)
        if args.audacity:
            try:
                run([sys.executable, "-B", str(ROOT/"scripts"/"audacity_bridge.py"), str(out)], timeout=50)
            except (RuntimeError, OSError, subprocess.TimeoutExpired) as error:
                report["audacity"] = "AUP3 failed, LOF available"
                save(out/"report.json", report)
                raise RuntimeError(f"Audio dan MP4 siap. Audacity gagal. Buka stems/audacity.lof. {error}") from error
            report["audacity"] = "AUP3"
            save(out/"report.json", report)
    print(json.dumps({"output": str(out), **report}, ensure_ascii=True))


if __name__ == "__main__":
    try:
        main(parse())
    except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as exc:
        print(f"VFX SFX: {exc}", file=sys.stderr)
        sys.exit(1)
