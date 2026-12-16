"""Visual heuristics. Scores mark changes in the picture, never game outcomes."""
import numpy as np

STYLES = ("arcane", "storm", "water", "fire", "shadow")
ROLES = ("rise", "charge", "sweep", "burst", "spark", "decay", "cancel")


def features(frames):
    # Process a few frames at a time to limit temporary allocations.
    measures = []
    prev = frames[0].astype(np.float32)
    for a in range(0, len(frames), 64):
        f = frames[a:a+64].astype(np.float32)
        delta = np.abs(np.diff(f, axis=0, prepend=prev[None])).max(axis=-1)
        prev = f[-1]
        rgb = f.mean(axis=(1, 2))
        brightness = rgb @ [.213, .715, .072]
        contrast = f.max(axis=-1) - f.min(axis=-1)
        saturated = np.mean(contrast, axis=(1, 2))
        # Bright particles may occupy much less than 1% of the picture.
        flat = delta.reshape(len(f), -1)
        top = max(1, round(flat.shape[1]*.012))
        local = np.partition(flat, -top, axis=1)[:, -top:].mean(axis=1)
        global_change = flat.mean(axis=1)
        lit = np.mean(f.min(axis=-1) > 202, axis=(1, 2))
        # A tiny, saturated glint need not contain a single white pixel.
        highlights = np.maximum(f @ [.213, .715, .072] - 155, 0).mean(axis=(1, 2))
        measures.append(np.column_stack((brightness, saturated, global_change, local, lit, rgb, highlights)))
    return np.concatenate(measures)


def detect(times, frames, duration_us, style, intensity):
    f = features(frames)
    lum, chroma, motion, local, lit = f[:, :5].T
    t = times / 1e6
    # Changes in both directions: a burst can also darken the picture.
    changes = np.diff(f, axis=0, prepend=f[:1])
    flash = np.abs(changes[:, 0]) + 85*np.maximum(0, changes[:, 4])
    score = .72*motion + .17*local + .32*flash + .20*np.abs(changes[:, 1])
    # Suppress the start/end ramps of a fade to black.
    faded = ((t < .6) & (lum[0] < 5)) | ((duration_us/1e6-t < .5) & (lum[-1] < 5))
    score[faded & (local < 45)] *= .14
    median = np.median(score)
    floor = max(4., min(32., median + 1.6*np.median(np.abs(score-median))))
    high = max(20., float(np.percentile(score, 98)))
    floor = max(floor, min(23., .22*high))
    peaks = []
    for i in np.argsort(-score, kind="stable"):
        if score[i] < floor or len(peaks) >= min(96, 2+round(duration_us/400000)):
            break
        if i == 0 or duration_us-times[i] < 40000:
            continue
        if any(abs(t[i]-t[j]) < .245 for j in peaks):
            continue
        # Ignore sustained camera motion unless it changes abruptly.
        before = score[max(0, np.searchsorted(t, t[i]-.33)):i]
        if len(before) and score[i] < np.median(before)*1.23 and flash[i] < 10:
            continue
        peaks.append(int(i))
    peaks.sort()
    if style == "auto":
        # Hue is only a palette suggestion. Compare moving pixels to the background.
        weighted = np.zeros(3)
        for i in peaks:
            rgb = frames[i].astype(float)
            delta = np.abs(rgb-frames[i-1]).max(axis=2)
            weighted += np.average(rgb.reshape(-1, 3), weights=delta.ravel()+1e-5, axis=0)-f[i, 5:8]
        r, g, b = weighted/max(1, len(peaks))
        style = ("fire" if r > b+18 and g > b+6 else
                 "shadow" if r > g+12 or np.median(lum) < 35 else
                 "storm" if b > r+15 else "arcane")
    events = []

    def mark(at, role, duration, level, peak):
        events.append(dict(atMs=round(float(t[at]*1000), 3), role=role,
                           durationMs=int(round(duration)), strength=round(float(level), 3),
                           frame=int(at), peakFrame=peak, score=round(float(score[peak]), 2)))

    for n, i in enumerate(peaks):
        prev = peaks[n-1] if n else 0
        nxt = peaks[n+1] if n+1 < len(peaks) else None
        next_t = t[nxt] if nxt is not None else duration_us/1e6
        gap = next_t-t[i]
        # Walk back from peak change to the leading edge on the original PTS grid.
        onset = i
        while (onset > prev+1 and t[i]-t[onset-1] <= .15
               and score[onset-1] >= max(2.5, .22*score[i])):
            onset -= 1
        strong = score[i] >= max(24., high*.63)
        power = min(1., score[i]/high)
        # A return to the pre-effect palette after a hold is a closing gesture.
        ref = f[min(len(t)-1, np.searchsorted(t, min(.5, t[peaks[0]]*.8))), 5:8]
        after = f[min(len(t)-1, np.searchsorted(t, t[i]+.2)), 5:8]
        # A bright local accent at the end of a sweep. Keep both time anchors.
        glint = (strong and motion[i] < 10 and local[i] > 110 and changes[i, 0] > .24
                 and changes[i, 8] > max(.12, .35*f[i-1, 8]))
        if (strong and n and t[i]-t[prev] > .8 and gap > .35
                and np.linalg.norm(after-ref) < 14
                and np.linalg.norm(f[max(0,onset-3), 5:8]-ref) > 45):
            role = "decay"
        elif glint:
            lead = t[i]-t[onset]
            if lead >= .075:
                mark(onset, "sweep", (lead+.03)*1000, .6, i)
            role = "burst"
        elif strong and (flash[i] > 7 or motion[i] > 13):
            role = "burst"
        elif power < .26 and n and t[i]-t[prev] < .7:
            role = "spark"
        else:
            role = "sweep"
        if role == "burst":
            # Anchor the transient close to the steepest edge, not a long ramp.
            onset = i
            while not glint and onset > prev+1 and t[i]-t[onset-1] <= .05 and score[onset-1] >= score[i]*.45:
                onset -= 1
        if role == "burst" and not glint and gap > .45 and t[onset]-t[prev] > .55:
            ramp = int(np.searchsorted(t, t[onset]-.37))
            if t[onset]-t[ramp] >= .045:
                mark(ramp, "rise", (t[onset]-t[ramp])*1000, .52, i)
        length = {"spark": 230, "sweep": 330, "decay": 540, "burst": 950}[role]
        if style == "water" and role == "burst":
            # Leave foam after the main swell even if a small ripple is detected later.
            next_accent = next((t[p] for p in peaks[n+1:] if score[p] >= .8*high), duration_us/1e6)
            length = np.clip(1000*(next_accent-t[onset])*.85, 680, 2400)
            gap = max(gap, length/1000)
        if (style == "water" and role == "sweep" and n and score[i] < .34*high
                and t[i]-t[prev] < .95 and score[prev] > high):
            role, length = "spark", 360
        mark(onset, role, min(length, max(220, (gap+.15)*1000)), .43+.57*power, i)
        # A persistent change followed by a quiet hold, not a timed guess at a hit.
        if nxt is not None and gap > .86 and role in ("burst", "sweep"):
            start = int(np.searchsorted(t, t[i]+.08))
            stop = t[nxt]-.14
            mid = int(np.searchsorted(t, (t[i]+t[nxt])/2))
            changed = np.linalg.norm(f[mid, 5:8]-f[max(0, onset-5), 5:8]) > 6
            if start < len(t) and changed and stop-t[start] > .35:
                mark(start, "charge", min(5000, 1000*(stop-t[start])), .51, i)
    events.sort(key=lambda e: e["atMs"])
    return dict(version=1, style=style, intensity=intensity, events=events), np.column_stack((f[:, :5], score))
