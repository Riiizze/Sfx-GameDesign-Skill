"""Deterministic mono synthesis, cue masters and aligned editable stems."""
from pathlib import Path
import hashlib
import json
import math
import wave

import numpy as np

RATE = 48000
STEMS = ("motion", "body", "detail", "tail")
RIGHTS = "Original procedural synthesis by Game SFX Design v4. No source audio or samples."
# tonal centre, weight, air bandwidth, resonance ratios
PALETTES = {
    "storm": (155, 62, 8800, (2.05, 3.15, 5.23, 7.12)),
    "fire": (104, 52, 5900, (1.01, 2.03, 3.88, 6.11)),
    "water": (196, 68, 4900, (1.5, 2.00, 3.01, 4.06)),
    "shadow": (98, 49, 3400, (1.01, 1.49, 2.06, 3.11)),
    "arcane": (220, 82, 7300, (1.5, 2.0, 3.0, 5.0)),
}


def noise(rng, n, low, high):
    # Smooth frequency shoulders, normalized RMS. No external audio assets.
    f = np.fft.rfftfreq(n, 1/RATE)
    band = (1-np.exp(-(f/low)**4)) * np.exp(-(f/high)**4)
    signal = np.fft.irfft(np.fft.rfft(rng.standard_normal(n))*band, n=n)
    return signal/max(1e-8, np.std(signal))


def glide(t, start, end, tau):
    return np.sin(2*np.pi*(end*t+(start-end)*tau*(-np.expm1(-t/tau))))


def ramp(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)


def layers(event, style, intensity, seed):
    rng = np.random.default_rng(seed)
    centre, low, high, ratios = PALETTES[style]
    duration = event["durationMs"]/1000
    n = round(duration*RATE)
    t = np.arange(n)/RATE
    u = t/duration
    role = event["role"]
    pitch = 2**(rng.uniform(-.9, .9)/12)
    centre *= pitch
    low *= pitch
    tracks = np.zeros((4, n))
    motion, body, detail, tail = tracks
    air = noise(rng, n, 350, high)
    rumble = noise(rng, n, 38, 335)
    grit = noise(rng, n, 750, high*.8)
    if role == "burst":
        motion += .23*air*np.exp(-t/.029)
        body += .88*glide(t, 4.6*low, low, .034)*np.exp(-t/.15)
        body += .25*glide(t, 2.2*centre, 1.7*low, .024)*np.exp(-t/.088)
        body += .33*rumble*np.exp(-t/(.16 if style == "fire" else .11))
        detail += .16*grit*ramp(t/.008)*np.exp(-t/.088)
        tail += (.18*rumble+.095*air)*ramp(t/.045)*np.exp(-3.3*u)
        if style == "water":
            tail += .205*air*ramp(t/.075)*np.exp(-2.8*u)
            tail += .22*noise(rng, n, 85, 980)*ramp(t/.095)*np.exp(-2.0*u)
        if style == "shadow":
            body += .22*glide(t, 680, 101, .062)*np.exp(-t/.18)
        if style in ("storm", "fire"):
            body[:] = 1.08*np.tanh(body*1.55)
    elif role in ("sweep", "rise"):
        apex = rng.uniform(.19, .47)
        shape = (ramp(u/.90) if role == "rise" else
                 ramp(u/apex)*np.exp(-4.3*np.maximum(0, u-apex)))
        motion += (.16*rumble + .14*air)*shape
        up = role == "rise"
        body += .26*shape*glide(t, low if up else centre*rng.uniform(2.3, 4.6),
                                  centre*3 if up else low, duration*.34)
        detail += .074*grit*shape**2
        tail += .065*air*ramp(u/.39)*np.exp(-2*u)
    elif role == "charge":
        env = ramp(t/.095)*ramp((duration-t)/.09)
        pulse = (.77+.16*np.sin(2*np.pi*(3.2*t+1.6*u*u))+.07*np.sin(63*t))
        motion += env*pulse*(.086*rumble+.057*air)
        body += env*pulse*.142*(glide(t, low, centre, .135)+.56*np.sin(2*np.pi*centre*1.51*t))
        detail += env*.024*grit*(.3+u)
        if style == "water":
            motion += env*(.095*air+.10*rumble)*(.79+.2*np.sin(t*13))
        if style == "shadow":
            swell = 1 + .38*np.sin(2*np.pi*(1.4*t+1.2*u*u))
            body += env*.22*swell*np.tanh(2*glide(t, 117, 78, .33))
            detail += env*.085*glide(t, 190, 297, .42)*np.sin(t*18)
        tail += env*.036*noise(rng, n, 140, 690)
    elif role == "spark":
        body += .23*glide(t, centre*3, centre*6, .029)*np.exp(-t/.065)
        detail += .098*grit*np.exp(-t/.016)
    else:  # End or cancel. A falling gesture has no impact transient.
        k = 1 if role == "cancel" else 2
        env = ramp(t/.018)*np.exp(-4*u)
        body += .36*glide(t, k*centre*3.7, low*1.3, .065)*env
        motion += .11*air*env
        tail += .12*rumble*ramp(t/.07)*np.exp(-3.2*u)
        detail += .072*grit*ramp(t/.027)*np.exp(-9*u)

    if role in ("burst", "spark", "decay"):
        for j, ratio in enumerate(ratios):
            hz = centre*ratio*(2.5 if role == "spark" else 1)
            tail += (.115/(j+1)**.65)*glide(t, hz*1.032, hz, .02)*np.exp(-t/(.13+.024*j))

    # Bubbles, arcs, embers and glints have distinct pitch paths and envelopes.
    if role not in ("cancel", "decay"):
        density = dict(water=52, fire=69, storm=35, shadow=18, arcane=11)[style]
        for _ in range(int(density*min(2., duration)*intensity)):
            pos = rng.random()**(1.65 if role == "burst" else 1)
            start = int(pos*n)
            length = rng.uniform(.011, .077) if style != "arcane" else .21
            end = min(n, start+round(length*RATE))
            tt = t[:end-start]
            hz = rng.uniform(340, 1900)
            env = ramp(tt/.0012)*np.exp(-5*tt/length)
            if style == "water":
                grain = glide(tt, hz, hz*1.64, .015)
            elif style == "fire":
                grain = grit[start:end]
            elif style == "storm":
                grain = np.sign(glide(tt, hz*2, hz*.37, .003))*.7 + .37*air[start:end]
            elif style == "shadow":
                grain = glide(tt, hz*.68, hz*.19, .011)
            else:
                grain = np.sin(2*np.pi*tt*centre*rng.choice([3, 4, 6, 8]))
            amp = .11 if role == "burst" else .055
            if style == "water":
                amp *= 2.4
            detail[start:end] += grain*env*amp*(1-pos*.67 if role == "burst" else 1)
    if style in ("water", "arcane") and role in ("sweep", "spark"):
        # Short bell tones drift independently from the noise sweep.
        for j, ratio in enumerate(ratios[1:]):
            tt = np.maximum(t-j*.033-.038, 0)
            hz = centre*ratio*rng.choice([1.0, 1.5, 2.0])
            tail += .15*glide(tt, hz*1.09, hz, .014)*ramp(tt/.004)*np.exp(-tt/.075)
    if role in ("sweep", "burst", "decay"):
        # Early reflections remain attached to the cue and stop at its fade.
        dry = motion+detail+.45*body
        for delay, level in ((.031,.14),(.067,.106),(.107,.074),(.163,.048)):
            lag = round(delay*RATE)
            if lag < n:
                tail[lag:] += dry[:-lag]*level
    if role == "burst":
        # Tame extreme crests before summing the four editable parts.
        tracks[:] = .80*np.tanh(tracks/.80)
    attack = .00065 if role == "burst" else .004
    fade = ramp(t/attack)*ramp((duration-t)/min(duration*.17, .045))
    tracks *= fade
    tracks *= event["strength"]
    return tracks


def quantize(x):
    if not np.isfinite(x).all() or np.max(np.abs(x)) >= .999:
        raise ValueError("Level di luar batas PCM.")
    return np.rint(x*32767).astype("<i2")


def write_wav(path: Path, samples):
    with wave.open(str(path), "wb") as stream:
        stream.setparams((1, 2, RATE, len(samples), "NONE", "not compressed"))
        stream.writeframes(samples.astype("<i2").tobytes())


def load_foley(path, roles):
    """Read an explicitly supplied library. No paths from video metadata or event plans."""
    if not path:
        return {}
    path = path.resolve(strict=True)
    lib = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(lib, dict) or not lib or set(lib)-set(roles):
        raise ValueError("Unknown or empty foley role map.")
    result = {}
    for role, spec in lib.items():
        if not isinstance(spec, dict) or set(spec)-{"file","rights","semitones","gainDb"}:
            raise ValueError("Invalid foley spec.")
        file, rights = spec.get("file"), spec.get("rights")
        if not isinstance(rights, str) or not rights.strip():
            raise ValueError(f"{role} requires a rights note.")
        if not isinstance(file, str) or not file.lower().endswith(".wav") or Path(file).name != file:
            raise ValueError("Use a WAV filename next to the foley JSON.")
        source = (path.parent/file).resolve(strict=True)
        if source.parent != path.parent or not source.is_file() or source.stat().st_size > 2_000_000:
            raise ValueError("Expected a short local WAV.")
        pitch, gain = spec.get("semitones", 0), spec.get("gainDb", -10)
        if (type(pitch) not in (int,float) or not -12 <= pitch <= 12
                or type(gain) not in (int,float) or not -48 <= gain <= 0):
            raise ValueError("Use -12..12 semitones and -48..0 gainDb.")
        try:
            with wave.open(str(source), "rb") as w:
                if w.getparams()[:3] != (1, 2, RATE) or not 480 <= w.getnframes() <= 8*RATE:
                    raise ValueError("Use PCM16 mono 48 kHz, 10 ms to 8 s.")
                raw = w.readframes(w.getnframes())
                if len(raw) != w.getnframes()*2:
                    raise ValueError("Truncated WAV.")
        except (wave.Error, EOFError) as error:
            raise ValueError("Invalid WAV.") from error
        pcm = np.frombuffer(raw, "<i2").astype(float)/32768
        if np.max(np.abs(pcm)) >= 32767/32768 or np.std(pcm) < .00001:
            raise ValueError("Clipped or silent foley source.")
        # Pitch via playback speed. Low-pass before shortening to avoid aliasing.
        speed = 2**(pitch/12)
        pcm -= pcm.mean()
        if speed > 1:
            spectrum = np.fft.rfft(pcm)
            spectrum *= ramp((.5/speed-np.fft.rfftfreq(len(pcm)))/.025)
            pcm = np.fft.irfft(spectrum, n=len(pcm))
        sample = np.interp(np.arange(0,len(pcm),speed), np.arange(len(pcm)), pcm)
        result[role] = (sample*10**(gain/20), dict(file=file, rights=rights, semitones=pitch, gainDb=gain,
                         sha256=hashlib.sha256(source.read_bytes()).hexdigest()))
    return result


def render(plan, duration_us, out, library=None):
    n = round(duration_us*RATE/1e6)
    (out/"wav").mkdir()
    (out/"stems").mkdir()
    bus = np.zeros((4, n))
    markers = []
    manifest = dict(schemaVersion=1, project="VFX preview", renderer="Game SFX Design/4.0.0",
                    format="PCM16 mono 48000 Hz", seed=plan["seed"], cues=[])
    starts = [round(e["atMs"]*RATE/1000) for e in plan["events"]]
    bursts = [s for s, e in zip(starts, plan["events"]) if e["role"] == "burst"]
    for j, (s, event) in enumerate(zip(starts, plan["events"])):
        role = event["role"]
        name = f"vfx_{j+1:03}_{role}"
        seed = event["seed"]
        parts = layers(event, plan["style"], plan["intensity"], seed)
        rights = RIGHTS
        if library and role in library:
            sound, info = library[role]
            manifest.setdefault("foley", {})[role] = info
            length = min(len(sound), parts.shape[1])
            window = ramp(np.arange(length)/48)*ramp(np.arange(length-1,-1,-1)/480)
            parts[2,:length] += sound[:length]*window*event["strength"]
            rights = "Procedural synthesis plus " + info["file"] + " — " + info["rights"]
        cue = parts.sum(axis=0)
        limit = min(n-s, len(cue))
        part = parts[:, :limit]
        if role in ("sweep", "charge", "rise"):
            # Briefly dip only the layers that lead into an accent.
            for b in bursts:
                if s < b and b-s < limit+round(.14*RATE):
                    left, right = max(0, b-s-round(.14*RATE)), min(limit, b-s+round(.07*RATE))
                    dt = (np.arange(left, right)+s-b)/RATE
                    part[:, left:right] *= 1-.82*ramp((dt+.14)/.09)*ramp((.07-dt)/.065)
        bus[:, s:s+limit] += part
        # Save a clean complete cue outside of the mix automation, for reuse in a game.
        peak = np.max(np.abs(cue))
        if peak < 1e-6:
            raise ValueError(f"Silent cue: {name}")
        path = out/"wav"/(name+".wav")
        write_wav(path, quantize(cue*(.64/peak)))
        marker = f"{role.capitalize()}{j+1:03}"
        markers.append(f"{s/RATE:.6f}\t{min(n,s+limit)/RATE:.6f}\t{name}")
        variant = dict(file=f"wav/{name}.wav", seed=seed, rights=rights,
                       sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                       durationMs=round(1000*len(cue)/RATE, 3))
        manifest["cues"].append(dict(id=name, marker=marker, phase="residue" if role == "decay" else "gesture",
            trigger="animation_marker", timing="proposed", emitter="ground" if role == "burst" else "source",
            priority="core" if role == "burst" else "secondary", atMs=event["atMs"],
            previewSample=s, previewCutSamples=len(cue)-limit, variants=[variant]))
    bus *= ramp(np.arange(n-1, -1, -1)/min(n, .035*RATE))
    peak = max(np.max(np.abs(bus.sum(axis=0))), np.max(np.abs(bus)))
    if peak < 1e-6:
        raise ValueError("Mix kosong. Periksa rencana cue.")
    gain = (.53*math.sqrt(plan["intensity"]))/peak
    stems = quantize(bus*gain)
    mix = stems.sum(axis=0, dtype=np.int32)
    if np.max(np.abs(mix)) >= 32767:
        raise ValueError("Mix clipping.")
    for name, track in zip(STEMS, stems):
        write_wav(out/"stems"/(name+".wav"), track)
    write_wav(out/"mix.wav", mix)
    (out/"labels.txt").write_text("\n".join(markers)+"\n", encoding="utf-8")
    (out/"stems"/"audacity.lof").write_text("".join(f'file "{s}.wav"\n' for s in STEMS), encoding="ascii")
    return manifest, dict(rate=RATE, samples=n, peakDbfs=round(20*math.log10(np.max(np.abs(mix))/32768), 3),
                          mixGain=round(gain, 7), clipped=0, stems=list(STEMS), sourceAudioUsed=False)
