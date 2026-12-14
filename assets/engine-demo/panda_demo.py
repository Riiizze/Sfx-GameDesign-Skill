"""Panda3D 1.10.16: real audio device by default, or OpenAL wave via verify.py."""
from pathlib import Path
import json
import time
from panda3d.core import AudioManager, Filename, loadPrcFileData

ROOT = Path(__file__).resolve().parent
# Panda: +Y forward, +Z up. Positive X is listener right here and in Godot.
SIDES = {"source": (-1, 1, 0), "target": (1, 1, 0)}


def run():
    loadPrcFileData("", "audio-library-name p3openal_audio")
    manager = AudioManager.createAudioManager()
    if not manager.isValid():
        raise RuntimeError("Missing or unavailable OpenAL driver")
    sound_bank, used, accepted = {}, set(), []
    try:
        manager.audio3dSetListenerAttributes(0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1)
        sheet = json.loads((ROOT / "cues.json").read_text("utf-8"))
        if sheet["schemaVersion"] != 1:
            raise ValueError("Unsupported schema")
        for c in sheet["cues"]:
            name = c.get("marker", c.get("outcome", c["id"]))
            key = (c["trigger"], name)
            src = (ROOT / c["variants"][0]["file"]).resolve()
            if key in sound_bank or src.parent != ROOT / "wav" or not src.is_file():
                raise ValueError(f"Invalid route or WAV: {key}")
            spatial = c["emitter"] != "ui"
            sound = manager.getSound(Filename.fromOsSpecific(str(src)), spatial)
            if not sound or sound.length() <= 0:
                raise RuntimeError(f"Empty audio: {src}")
            sound.setVolume(0.55)
            if spatial:
                sound.set3dAttributes(*SIDES[c["emitter"]], 0, 0, 0)
                sound.set3dMinDistance(2)
            # The fixture intentionally separates repeated uses of the same clip.
            # Pool additional voices if your game overlaps identical sounds.
            sound_bank[key] = c, sound

        start = time.monotonic()

        def pump(until_ms):
            while (remaining := until_ms / 1000 - (time.monotonic() - start)) > 0:
                manager.update()
                time.sleep(min(0.005, remaining))

        for e in sheet["scenario"]:
            pump(e["atMs"])
            binding = sound_bank.get((e["trigger"], e["signal"]))
            if binding is None:
                continue
            cue, sound = binding
            if cue["phase"] == "outcome":
                contact = (e["castId"], e["hitIndex"])
                if contact in used or not contact[0] or contact[1] < 0:
                    continue
                used.add(contact)
            sound.play()
            manager.update()
            print(f'{e["atMs"]:04d} ms  {cue["id"]} / {cue["emitter"]}')
            accepted.append(cue["id"])
        pump(sheet["endMs"])
        if accepted != sheet["expected"]:
            raise AssertionError(accepted)
        print("ACCEPTED=" + json.dumps(accepted))
    finally:
        manager.shutdown()


if __name__ == "__main__":
    run()
