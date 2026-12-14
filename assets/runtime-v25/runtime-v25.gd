extends Node3D
# This is a one-shot local test fixture. Never wire arbitrary clients to result().
const LOCATIONS := { "left": Vector3(-1, 0, -1), "right": Vector3(1, 0, -1) }
var capture: AudioEffectCapture
var fixture: Dictionary
var routes: Dictionary = {}
var loaded: Dictionary = {}
var muted: Dictionary = {}
var consumed: Dictionary = {}
var closed: Dictionary = {}
var accepted: Array = []
var status := Label.new()

func _ready() -> void:
    var doc = JSON.parse_string(FileAccess.get_file_as_string("res://runtime-cues-v25.json"))
    if not doc is Dictionary or doc.get("schemaVersion") != 1:
        return fail("Invalid cue sheet")
    fixture = doc.runtimeFixture
    for cue in doc.cues:
        if cue.trigger == "animation_marker":
            routes["marker:" + cue.marker] = cue
        elif cue.trigger == "confirmed_result":
            routes["result:" + cue.outcome] = cue
        elif cue.trigger == "game_event":
            routes["feedback:" + cue.id] = cue
    for id in fixture.assets.keys():
        if fixture.assets[id].state == "ready":
            load_clip(id)
    var camera := Camera3D.new()
    add_child(camera)
    camera.make_current()
    add_child(status)
    status.position = Vector2(24, 24)
    status.add_theme_font_size_override("font_size", 21)
    status.text = "Signal Yard v2.5   |   source + target / UI\n"
    var args := OS.get_cmdline_user_args()
    var output := ""
    if "--capture" in args:
        var index := args.find("--capture") + 1
        if index >= args.size():
            return fail("Pass a new absolute capture path")
        output = args[index]
        if not output.is_absolute_path() or not output.ends_with(".wav") or FileAccess.file_exists(output):
            return fail("Pass a new absolute .wav capture path")
        capture = AudioEffectCapture.new()
        capture.buffer_length = 10.0
        AudioServer.add_bus_effect(0, capture)
        capture.clear_buffer()
    var started := Time.get_ticks_msec()
    for e in fixture.events:
        var wait_ms := int(e.atMs) - (Time.get_ticks_msec() - started)
        if wait_ms > 0:
            await get_tree().create_timer(wait_ms * 0.001).timeout
        dispatch(e)
    var remaining := int(fixture.endMs) - (Time.get_ticks_msec() - started)
    if remaining > 0:
        await get_tree().create_timer(remaining * 0.001).timeout
    for row in fixture.expected:
        row[0] = int(row[0])
    if accepted != fixture.expected:
        return fail("Unexpected accepted list: " + str(accepted))
    print("ACCEPTED=" + JSON.stringify(accepted))
    if capture:
        if capture.get_discarded_frames() or capture.get_frames_available() < 1:
            return fail("Incomplete capture")
        var frames := capture.get_buffer(capture.get_frames_available())
        var data := PackedByteArray()
        data.resize(frames.size() * 4)
        for i in frames.size():
            data.encode_s16(i * 4, roundi(clampf(frames[i].x, -1.0, 1.0) * 32767.0))
            data.encode_s16(i * 4 + 2, roundi(clampf(frames[i].y, -1.0, 1.0) * 32767.0))
        var wav := AudioStreamWAV.new()
        wav.format = AudioStreamWAV.FORMAT_16_BITS
        wav.stereo = true
        wav.mix_rate = int(AudioServer.get_mix_rate())
        wav.data = data
        if wav.save_to_wav(output) != OK:
            return fail("Capture could not save")
    get_tree().quit()

func fail(why: String) -> void:
    push_error(why)
    get_tree().quit(1)

func load_clip(id: String) -> void:
    if not fixture.assets.has(id):
        return
    var path: String = fixture.assets[id].file
    if not path.begins_with("wav/") or ".." in path or "\\" in path or not path.ends_with(".wav"):
        return
    path = "res://" + path
    if FileAccess.file_exists(path):
        var stream := AudioStreamWAV.load_from_file(path)
        if stream and stream.get_length() > 0:
            loaded[id] = stream

func dispatch(e: Dictionary) -> void:
    match e.type:
        "asset_ready":
            load_clip(e.asset)
            return
        "close":
            closed[e.cast] = true
            return
        "mute":
            muted[e.bus] = e.value
            if e.value:
                for child in get_children():
                    if child.get_meta("voice_bus", "") == e.bus:
                        child.stop()
                        child.queue_free()
            return
    var cue = routes.get(e.type + ":" + e.name)
    if cue == null:
        return # An unnamed/parasitic VFX marker cannot play the outcomes.
    var side := "center"
    var key: String
    if e.type == "result":
        if e.authority != "final" or closed.has(e.cast) or e.cast == "" or not LOCATIONS.has(e.target) or e.index < 0:
            return
        key = JSON.stringify(["result", e.cast, int(e.index), e.target])
        side = e.target
    elif e.type == "marker":
        if closed.has(e.cast) or e.cast == "":
            return
        key = JSON.stringify(["marker", e.cast, e.name])
        side = "left"
    else:
        if e.event == "":
            return
        key = JSON.stringify(["feedback", e.event])
    if consumed.has(key):
        return
    consumed[key] = true # Commit even on mute/missing; do not make a stale sound later.
    var bus := "ui" if cue.emitter == "ui" else "world"
    if muted.get(bus, false):
        return
    var audio_id: String = cue.id if loaded.has(cue.id) else fixture.fallback.get(cue.id, "")
    if not loaded.has(audio_id):
        return
    var voice
    if side == "center":
        voice = AudioStreamPlayer.new()
    else:
        voice = AudioStreamPlayer3D.new()
        voice.position = LOCATIONS[side]
        voice.attenuation_model = AudioStreamPlayer3D.ATTENUATION_DISABLED
    voice.stream = loaded[audio_id]
    voice.volume_db = linear_to_db(0.55)
    voice.set_meta("voice_bus", bus)
    add_child(voice)
    voice.finished.connect(voice.queue_free)
    voice.play()
    accepted.append([int(e.atMs), cue.id, audio_id, side])
    status.text += "\n%04d   %s  /  %s  /  %s" % [e.atMs, cue.id, audio_id, side]
