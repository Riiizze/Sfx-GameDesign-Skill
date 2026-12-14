extends Node3D
# Godot 4.x. This standalone project reads the same sheet as the other adapters.
# Manual: godot --path .   |   QA: use verify.py for both headless engines.
const SIDES := {"source": Vector3(-1, 0, -1), "target": Vector3(1, 0, -1)}
var routes := {}
var used := {}
var accepted := []
var sheet: Dictionary
var capture: AudioEffectCapture
var status := Label.new()
var start: int

func _ready() -> void:
    sheet = JSON.parse_string(FileAccess.get_file_as_string("res://cues.json"))
    if sheet.get("schemaVersion") != 1:
        return fail("Cue sheet schema mismatch")
    var camera := Camera3D.new()
    add_child(camera)
    camera.make_current()
    add_child(status)
    status.position = Vector2(26, 24)
    status.add_theme_font_size_override("font_size", 21)
    status.text = "Signal Yard   /   Left: source     Right: target     Center: UI\n"
    var args := OS.get_cmdline_user_args()
    var output := ""
    if "--capture" in args:
        var idx := args.find("--capture") + 1
        if idx >= args.size():
            return fail("Use verify.py or provide a new absolute path ending with godot.wav")
        output = args[idx]
        if not output.is_absolute_path() or output.get_file() != "godot.wav" or FileAccess.file_exists(output):
            return fail("Capture path must be a new absolute godot.wav file")
        capture = AudioEffectCapture.new()
        capture.buffer_length = 6.0
        AudioServer.add_bus_effect(0, capture)
    for c in sheet.cues:
        var key: String = c.trigger + ":" + c.get("marker", c.get("outcome", c.id))
        var path: String = c.variants[0].file
        if routes.has(key) or not path.begins_with("wav/") or ".." in path or "\\" in path:
            return fail("Invalid route or asset path: " + key)
        var stream := AudioStreamWAV.load_from_file("res://" + path)
        if not stream or stream.get_length() <= 0.0:
            return fail("Missing WAV: " + path)
        routes[key] = [c, stream]
    if capture:
        capture.clear_buffer()
    start = Time.get_ticks_msec()
    for event in sheet.scenario:
        var wait_ms: int = int(event.atMs) - (Time.get_ticks_msec() - start)
        if wait_ms > 0:
            await get_tree().create_timer(wait_ms / 1000.0).timeout
        route(event)
    await get_tree().create_timer(maxf(0.0, (sheet.endMs - (Time.get_ticks_msec() - start)) / 1000.0)).timeout
    if accepted != sheet.expected:
        return fail("Wrong event order: " + str(accepted))
    if capture:
        if capture.get_discarded_frames() > 0 or capture.get_frames_available() < 1:
            return fail("Incomplete capture")
        var frames := capture.get_buffer(capture.get_frames_available())
        var data := PackedByteArray()
        data.resize(4 * frames.size())
        for i in frames.size():
            data.encode_s16(i * 4, roundi(clampf(frames[i].x, -1.0, 1.0) * 32767.0))
            data.encode_s16(i * 4 + 2, roundi(clampf(frames[i].y, -1.0, 1.0) * 32767.0))
        var wav := AudioStreamWAV.new()
        wav.format = AudioStreamWAV.FORMAT_16_BITS
        wav.mix_rate = int(AudioServer.get_mix_rate())
        wav.stereo = true
        wav.data = data
        if wav.save_to_wav(output) != OK:
            return fail("WAV write failed")
        print("CAPTURE=", output)
    print("ACCEPTED=", JSON.stringify(accepted))
    get_tree().quit(0)

func route(e: Dictionary) -> void:
    var route_key: String = e.trigger + ":" + e.signal
    if not routes.has(route_key):
        return
    var binding: Array = routes[route_key]
    var cue: Dictionary = binding[0]
    if cue.phase == "outcome":
        var k := "%s:%d" % [e.castId, e.hitIndex]
        if e.castId.is_empty() or int(e.hitIndex) < 0 or used.has(k):
            return
        used[k] = true
    var player
    if cue.emitter == "ui":
        player = AudioStreamPlayer.new()
    else:
        player = AudioStreamPlayer3D.new()
        player.position = SIDES[cue.emitter]
        player.attenuation_model = AudioStreamPlayer3D.ATTENUATION_DISABLED
    player.stream = binding[1]
    player.volume_db = linear_to_db(0.55)
    add_child(player)
    player.finished.connect(player.queue_free)
    player.play()
    accepted.append(cue.id)
    status.text += "\n%04d ms     %s   /   %s" % [e.atMs, cue.id, cue.emitter]

func fail(reason: String) -> void:
    push_error(reason)
    get_tree().quit(1)
