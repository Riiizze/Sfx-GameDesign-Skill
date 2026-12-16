"""Exercise the actual CLI, including real FFmpeg and its timestamp checks."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import wave

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from audacity_bridge import assemble
from vfx_detect import detect, ROLES, STYLES
from vfx_media import tools, visual
from vfx_sfx import validate
from vfx_sound import layers, STEMS, load_foley, write_wav


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def pcm(path):
    with wave.open(str(path)) as f:
        assert f.getparams()[:3] == (1, 2, 48000)
        return np.frombuffer(f.readframes(f.getnframes()), "<i2").astype(np.int32)


class Design(unittest.TestCase):
    def test_static_and_flash(self):
        frames = np.zeros((20, 6, 8, 3), dtype=np.uint8)
        times = np.arange(20)*100000
        self.assertEqual(detect(times, frames, 2000000, "auto", 1)[0]["events"], [])
        frames[8:] = 255
        events = detect(times, frames, 2000000, "auto", 1)[0]["events"]
        self.assertEqual([e["atMs"] for e in events if e["role"] == "burst"], [800])

    def test_invalid_plan(self):
        meta = dict(durationUs=1000000, sourceStartUs=0)
        event = dict(role="burst", atMs=600, durationMs=500)
        plan = dict(version=1, style="water", events=[event])
        self.assertEqual(validate(plan, meta)["events"][0]["atMs"], 600)
        for patch in (dict(atMs=-1), dict(atMs=1001), dict(role="confirmed_hit"),
                      dict(durationMs=float("nan")), dict(strength=True), dict(seed=-1)):
            with self.assertRaises(ValueError):
                validate(dict(plan, events=[dict(event, **patch)]), meta)
        for patch in (dict(sourceStartUs=10), dict(events=[event, dict(event, atMs=500)])):
            with self.assertRaises(ValueError):
                validate(dict(plan, **patch), meta)

    def test_all_materials_and_gestures(self):
        for role in ROLES:
            audio = set()
            for style in STYLES:
                spec = dict(role=role, durationMs=160, strength=1)
                bus = layers(spec, style, 1, 276)
                self.assertEqual(bus.shape, (4, 7680))
                self.assertTrue(np.isfinite(bus).all())
                self.assertGreater(np.max(np.abs(bus)), .005)
                self.assertTrue(np.all(bus[:, 0] == 0))
                audio.add(bus.tobytes())
            self.assertEqual(len(audio), len(STYLES))

    def test_foley_permissions(self):
        with tempfile.TemporaryDirectory() as d:
            lib = Path(d)/"lib.json"
            for item in (dict(file="test.wav"), dict(file="../test.wav", rights="original")):
                lib.write_text(json.dumps(dict(burst=item)))
                with self.assertRaises(ValueError):
                    load_foley(lib, ROLES)

    def test_audacity_guard_and_order(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d).resolve()
            (folder/"stems").mkdir()
            for name in STEMS:
                (folder/"stems"/(name+".wav")).touch()
            calls = []
            def send(cmd):
                calls.append(cmd)
                if cmd.startswith("GetInfo:"):
                    return json.dumps([1 for s in calls if s.startswith("Import2:")])
                if cmd.startswith("SaveProject2:"):
                    (folder/"session.aup3").write_bytes(b"mock")
            with self.assertRaises(ValueError):
                assemble(folder, lambda cmd: '[{"name":"existing"}]')
            self.assertEqual(assemble(folder, send), folder/"session.aup3")
            self.assertEqual([s.split(":")[0] for s in calls],
                             ["GetInfo", "New", "GetInfo"]+["Import2"]*4+["GetInfo", "SaveProject2"])
            with self.assertRaises(FileExistsError):
                assemble(folder, send)


class Video(unittest.TestCase):
    def test_small_coloured_flash_after_sweep(self):
        video = ROOT/"assets/reference-lab/duel-A.mp4"
        meta, times, frames = visual(tools(), video, 0, None, (0, 0, 1, 1))
        events = detect(times, frames, meta["durationUs"], "storm", 1)[0]["events"]
        self.assertEqual([e["role"] for e in events[:2]], ["sweep", "burst"])
        self.assertEqual(events[1]["atMs"], 500)
        self.assertLess(events[0]["atMs"], events[1]["atMs"])

    def test_vfr_and_source_audio_isolation(self):
        with tempfile.TemporaryDirectory(prefix="sfx test ") as d:
            root = Path(d)
            ffmpeg, _ = tools()
            cmd = [ffmpeg, "-nostdin", "-v", "error"]
            # A flash begins at 600 ms and the 21st frame is delayed by 100 ms.
            subprocess.run([*cmd, "-f", "lavfi", "-i", "color=c=black:s=160x90:r=20:d=2",
                            "-vf", "drawbox=color=white:t=fill:enable='between(t,0.6,0.84)',"
                            "settb=1/1000,setpts='PTS+if(gte(N,20),100,0)'",
                            "-enc_time_base:v", "1:1000", "-fps_mode", "passthrough", "-c:v", "ffv1",
                            "silent.mkv"], cwd=d, check=True, timeout=30)
            subprocess.run([*cmd, "-i", "silent.mkv", "-f", "lavfi", "-i", "sine=f=880:d=2.1",
                            "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "pcm_s16le",
                            "musical.mkv"], cwd=d, check=True, timeout=30)

            def cli(video, folder, *args, ok=True):
                result = subprocess.run(["node", str(ROOT/"scripts"/"vfx-sfx.mjs"),
                                         video, "--out", folder, *args], cwd=d, timeout=90,
                                        env=dict(os.environ, SFX_PYTHON=sys.executable),
                                        capture_output=True)
                self.assertEqual(result.returncode == 0, ok, result.stderr.decode(errors="replace"))
                return root/folder

            a = cli("silent.mkv", "test A")
            b = cli("musical.mkv", "test B")
            self.assertFalse(read(a/"report.json")["video"]["sourceHasAudio"])
            self.assertTrue(read(b/"report.json")["video"]["sourceHasAudio"])
            self.assertEqual((a/"mix.wav").read_bytes(), (b/"mix.wav").read_bytes())
            report = read(a/"report.json")
            self.assertEqual(report["mix"]["clipped"], 0)
            self.assertEqual(report["preview"]["videoFrames"], 40)
            self.assertEqual(report["preview"]["maxVideoPtsErrorUs"], 0)
            self.assertEqual(report["video"]["durationUs"], 2100000)
            self.assertEqual((a/"motion.csv").read_text().splitlines()[21].split(",")[2], "1100000")
            self.assertIn(600, [c["atMs"] for c in read(a/"plan.json")["events"] if c["role"] == "burst"])
            self.assertTrue((a/"cue-qa.json").is_file())
            self.assertEqual(len((a/"labels.txt").read_text().splitlines()), report["cueCount"])
            self.assertEqual((a/"stems/audacity.lof").read_text().splitlines(),
                             [f'file "{s}.wav"' for s in STEMS])
            np.testing.assert_array_equal(sum(pcm(a/"stems"/(s+".wav")) for s in STEMS), pcm(a/"mix.wav"))
            cli("silent.mkv", "test A", ok=False)
            cli("silent.mkv", "bad crop", "--crop", "0", ".99", "1", ".2", ok=False)
            c = cli("silent.mkv", "analysis", "--analyze-only", "--start", ".112", "--end", "1.52")
            self.assertEqual(read(c/"plan.json")["sourceStartUs"], 150000)
            self.assertFalse((c/"mix.wav").exists())
            write_wav(root/"sample.wav", np.sin(np.arange(4800)*.13)*16000)
            (root/"lib.json").write_text(json.dumps({"burst":{"file":"sample.wav",
                                               "rights":"test tone", "semitones":3}}))
            hybrid = cli("silent.mkv", "foley", "--foley", "lib.json", "--plan", str(a/"plan.json"))
            manifest = read(hybrid/"cues.json")
            self.assertEqual(manifest["foley"]["burst"]["rights"], "test tone")
            for item in manifest["cues"]:
                v = item["variants"][0]
                used = item["id"].endswith("_burst")
                self.assertEqual("test tone" in v["rights"], used)
                self.assertEqual((a/v["file"]).read_bytes() != (hybrid/v["file"]).read_bytes(), used)


if __name__ == "__main__":
    unittest.main()
