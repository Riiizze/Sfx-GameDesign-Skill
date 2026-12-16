"""Decode visual evidence and mux a new soundtrack. No source audio is decoded."""
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
WIDTH, HEIGHT = 112, 64
MAX_FRAMES = 7200


def tools(directory=None):
    suffix = ".exe" if os.name == "nt" else ""
    directory = directory or os.environ.get("SFX_FFMPEG_BIN")
    if not directory:
        local = ROOT / ".sfx-local"
        pointer = local / "ffmpeg-bin.txt"
        if pointer.is_file():
            directory = pointer.read_text(encoding="utf-8-sig").strip()
        else:
            directory = next((p.parent for p in sorted((local / "ffmpeg").glob(
                "*/bin/ffmpeg" + suffix)) if p.is_file()), None)
    result = []
    for name in ("ffmpeg", "ffprobe"):
        exe = str(Path(directory).resolve() / (name + suffix)) if directory else shutil.which(name)
        if not exe or not Path(exe).is_file():
            raise ValueError(f"{name} tidak ditemukan. Berikan --ffmpeg-bin folder berisi kedua program.")
        result.append(exe)
    return result


def run(args, timeout=180):
    p = subprocess.run(args, stdin=subprocess.DEVNULL, capture_output=True, timeout=timeout)
    if p.returncode:
        raise RuntimeError(p.stderr.decode(errors="replace")[-1500:] or f"failed: {args[0]}")
    return p


def probe(bin_pair, path, frames=False):
    fields = "frame=best_effort_timestamp_time,duration_time" if frames else (
        "stream=index,codec_type,codec_name,width,height,avg_frame_rate,duration,sample_rate,start_time:format=duration")
    extra = ["-select_streams", "v:0", "-show_frames"] if frames else []
    return json.loads(run([bin_pair[1], "-v", "error", "-protocol_whitelist", "file,pipe",
                           *extra, "-show_entries", fields, "-of", "json", str(path)]).stdout)


def trim(start, end):
    # Both passes cut the same frames on the video clock, before resetting the origin.
    return f"settb=1/1000000,setpts=PTS-STARTPTS,trim=start={start:.6f}:end={end:.6f}"


def visual(bin_pair, path, start, end, crop):
    info = probe(bin_pair, path)
    video = next((s for s in info.get("streams", []) if s["codec_type"] == "video"), None)
    if not video:
        raise ValueError("Input tidak memiliki video.")
    if not video.get("width") or not video.get("height") or video["width"]*video["height"] > 34000000:
        raise ValueError("Resolusi di luar rentang analisis.")
    if end is None:
        end = float(video.get("duration", info.get("format", {}).get("duration", "nan")))
    if not (0 <= start < end and end-start <= 60 and math.isfinite(end)):
        raise ValueError("Pilih segmen video 0–60 detik dengan --start dan --end dalam detik.")
    vf = trim(start, end) + f",scale={WIDTH}:{HEIGHT}:flags=area,format=rgb24,showinfo"
    out = run([bin_pair[0], "-nostdin", "-hide_banner", "-nostats", "-protocol_whitelist", "file,pipe",
               "-threads:v", "4", "-filter_threads", "2", "-t", str(end+.1),
               "-i", str(path), "-map", "0:v:0", "-an", "-vf", vf, "-frames:v", str(MAX_FRAMES+1),
               "-fps_mode", "passthrough", "-f", "rawvideo", "pipe:1"])
    lines = [s for s in out.stderr.decode(errors="replace").splitlines()
             if "Parsed_showinfo" in s and "pts_time:" in s]
    ticks = [int(re.search(r"\bpts:\s*(-?\d+)", line)[1]) for line in lines]
    frames = np.frombuffer(out.stdout, dtype=np.uint8).reshape(-1, HEIGHT, WIDTH, 3)
    if not 2 <= len(ticks) <= MAX_FRAMES or len(ticks) != len(frames) or np.any(np.diff(ticks) <= 0):
        raise ValueError("Diperlukan 2–7200 frame dengan PTS meningkat dan urutan decode utuh.")
    last = re.search(r"\bduration:\s*(\d+)", lines[-1])
    tail = int(last[1]) if last else 0
    tail = tail or int(np.median(np.diff(ticks)))
    length = (ticks[-1]+tail-ticks[0])/1e6
    if not .08 <= length <= 61:
        raise ValueError("Durasi frame di luar rentang.")
    x, y, w, h = crop
    if not (0 <= x < x+w <= 1 and 0 <= y < y+h <= 1 and w >= .05 and h >= .05):
        raise ValueError("Gunakan --crop X Y LEBAR TINGGI dalam pecahan 0–1, ukuran minimum 0,05.")
    region = frames[:, round(y*HEIGHT):round((y+h)*HEIGHT), round(x*WIDTH):round((x+w)*WIDTH)]
    times = np.array(ticks, dtype=np.int64)-ticks[0]
    meta = dict(sourceStartUs=ticks[0], start=start, end=end, durationUs=round(length*1e6),
                frameCount=len(times), sourceCodec=video["codec_name"], crop=list(crop),
                sourceSize=[video["width"], video["height"]], sourceHasAudio=any(
                    s["codec_type"] == "audio" for s in info["streams"]))
    return meta, times, region


def preview(bin_pair, path, out, meta, times):
    vf = trim(meta["start"], meta["end"]) + ",setpts=PTS-STARTPTS,pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p"
    movie = out/"preview.partial.mp4"
    run([bin_pair[0], "-nostdin", "-n", "-v", "error", "-protocol_whitelist", "file,pipe",
         "-threads:v", "4", "-filter_threads", "2", "-t", str(meta["end"]+.1),
         "-i", str(path), "-i", str(out/"mix.wav"), "-map", "0:v:0", "-map", "1:a:0",
         "-map_metadata", "-1", "-map_chapters", "-1", "-vf", vf,
         "-c:v", "libx264", "-threads:v", "4", "-preset", "veryfast", "-crf", "18", "-fps_mode", "passthrough",
         "-enc_time_base:v", "1:1000000", "-video_track_timescale", "1000000",
         "-c:a", "aac", "-aac_coder", "fast", "-b:a", "160k",
         "-movflags", "+faststart", str(movie)], timeout=300)
    streams = probe(bin_pair, movie)["streams"]
    pts = probe(bin_pair, movie, True)["frames"]
    encoded = np.array([round(float(f["best_effort_timestamp_time"])*1e6) for f in pts])
    if len(encoded) != len(times) or np.max(np.abs(encoded-times)) > 1000:
        raise ValueError("PTS pratinjau berubah lebih dari 1 ms atau jumlah frame berubah.")
    audio = [s for s in streams if s["codec_type"] == "audio"]
    if len(audio) != 1 or abs(float(audio[0]["start_time"])) > .002 or abs(
            float(audio[0]["duration"])-meta["durationUs"]/1e6) > .05:
        raise ValueError("Durasi atau titik nol audio pratinjau berbeda.")
    movie.rename(out/"preview.mp4")
    return dict(videoFrames=len(pts), maxVideoPtsErrorUs=int(np.max(np.abs(encoded-times))),
                audioCodec=audio[0]["codec_name"], audioSeconds=float(audio[0]["duration"]))


def loudness(bin_pair, path):
    out = run([bin_pair[0], "-nostdin", "-hide_banner", "-nostats", "-i", str(path),
               "-map", "0:a:0", "-vn", "-af", "loudnorm=print_format=json", "-f", "null", "-"])
    log = out.stderr.decode(errors="replace")
    values, _ = json.JSONDecoder().raw_decode(log[log.rindex("{"):])
    def finite(key):
        v = float(values[key])
        return v if math.isfinite(v) else None
    return dict(integratedLufs=finite("input_i"), truePeakDbtp=finite("input_tp"))
