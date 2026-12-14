"""Native Panda3D / OpenAL runtime. Run directly to use the default device."""
import json
from pathlib import Path
import time
from panda3d.core import AudioManager, Filename, loadPrcFileData

ROOT = Path(__file__).resolve().parent
SIDES = {"left": (-1, 1, 0), "right": (1, 1, 0)}


def run():
    d = json.loads((ROOT / "runtime-cues-v25.json").read_text("utf-8"))
    if d["schemaVersion"] != 1:
        raise ValueError("Unsupported schema")
    f = d["runtimeFixture"]
    modes = {"animation_marker": ("marker", "marker"), "confirmed_result": ("result", "outcome"),
             "game_event": ("feedback", "id")}
    routes = {(kind, c[signal]): c for c in d["cues"] for kind, signal in [modes[c["trigger"]]]}
    loadPrcFileData("", "audio-library-name p3openal_audio")
    audio = AudioManager.createAudioManager()
    if not audio.isValid():
        raise RuntimeError("An OpenAL driver is required")
    audio.audio3dSetListenerAttributes(0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1)
    sources = {}
    voices, accepted = [], []
    used, closed, muted = set(), set(), set()

    def load(id):
        path = (ROOT / f["assets"][id]["file"]).resolve()
        if path.parent == ROOT / "wav" and path.is_file() and path.suffix == ".wav":
            sources[id] = Filename.fromOsSpecific(str(path))

    def dispatch(e):
        kind = e["type"]
        if kind == "asset_ready":
            load(e["asset"])
            return
        if kind == "mute":
            bus = e["bus"]
            if e["value"]:
                muted.add(bus)
                for b, voice in voices:
                    if b == bus:
                        voice.stop()
            else:
                muted.discard(bus)
            return
        if kind == "close":
            closed.add(e["cast"])
            return
        c = routes.get((kind, e["name"]))
        if c is None:
            return
        side = "center"
        if kind == "result":
            cast, index, side = e["cast"], e["index"], e["target"]
            if (e["authority"] != "final" or not cast or cast in closed or
                    type(index) is not int or index < 0 or side not in SIDES):
                return
            key = (kind, cast, index, side)
        elif kind == "marker":
            if not e["cast"] or e["cast"] in closed:
                return
            side = "left"
            key = (kind, e["cast"], e["name"])
        else:
            if not e["event"]:
                return
            key = (kind, e["event"])
        if key in used:
            return
        used.add(key)
        bus = "ui" if c["emitter"] == "ui" else "world"
        if bus in muted:
            return
        # First available decoded clip; fallback already ready or drop.
        for asset in (c["id"], f["fallback"].get(c["id"])):
            if asset not in sources:
                continue
            voice = audio.getSound(sources[asset], side != "center")
            if not voice or voice.length() <= 0:
                continue
            voice.setVolume(0.55)
            if side != "center":
                voice.set3dAttributes(*SIDES[side], 0, 0, 0)
                voice.set3dMinDistance(2)
            voice.play()
            voices.append((bus, voice))
            accepted.append([e["atMs"], c["id"], asset, side])
            return

    try:
        for id, entry in f["assets"].items():
            if entry["state"] == "ready":
                load(id)
        start = time.monotonic()

        def pump(at):
            while (remain := at * 0.001 - (time.monotonic() - start)) > 0:
                audio.update()
                time.sleep(min(.004, remain))

        for e in f["events"]:
            pump(e["atMs"])
            dispatch(e)
        pump(f["endMs"])
        if accepted != f["expected"]:
            raise RuntimeError(f"Unexpected accepted list: {accepted}")
        print(f"ACCEPTED={json.dumps(accepted)}")
    finally:
        audio.shutdown()


if __name__ == "__main__":
    run()
