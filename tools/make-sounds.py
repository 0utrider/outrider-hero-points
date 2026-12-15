#!/usr/bin/env python3
"""Synthesises the Hero Point sounds (bells and a soft pad, no samples, nothing to license).
Usage: python3 tools/make-sounds.py [OUTDIR]   (default assets/sounds; needs ffmpeg)
Writes hero-fanfare, hero-spend, hero-awe and hero-torch .ogg. Seeded, so a rerun gives the same files."""
import math, os, random, subprocess, sys, tempfile, wave, struct

SR = 44100
TAU = 6.283185307179586


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


N = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def note(name):
    """'C4' -> midi; 'F#5', 'Bb3' ok."""
    n = N[name[0]]
    i = 1
    if name[i] == "#":
        n += 1; i += 1
    elif name[i] == "b":
        n -= 1; i += 1
    return 12 * (int(name[i:]) + 1) + n


def env(t, dur, att, rel):
    if t < att:
        return t / att
    if t > dur:
        return max(0.0, 1 - (t - dur) / rel)
    return 1.0


def bell(f, dur=1.8, vel=1.0, bright=1.0):
    n = int(dur * SR)
    partials = [(1.0, 1.0, 1.0), (2.0, 0.55, 0.7), (2.76, 0.35, 0.5), (4.1, 0.2, 0.35), (5.4, 0.14 * bright, 0.25), (8.93, 0.07 * bright, 0.15)]
    out = [0.0] * n
    for r, a, d in partials:
        tau = dur * 0.33 * d
        w = TAU * f * r
        for i in range(n):
            t = i / SR
            out[i] += a * math.sin(w * t) * math.exp(-t / tau)
    for i in range(min(n, 80)):
        out[i] *= i / 80
    return [v * vel * 0.45 for v in out]


def pad(f, dur, att=0.8, rel=1.0, vel=1.0):
    """Soft sine pad (octave and fifth stacked), for the chime sets."""
    n = int((dur + rel) * SR)
    out = [0.0] * n
    for r, a in ((1, 1.0), (2, 0.35), (3, 0.18)):
        w = TAU * f * r
        for i in range(n):
            t = i / SR
            out[i] += a * math.sin(w * t + 0.4 * math.sin(TAU * 4.7 * t) * 0.01) * env(t, dur, att, rel)
    return [v * vel * 0.3 for v in out]


def embers(dur, vel=1.0, seed=7):
    rng = random.Random(seed)
    n = int(dur * SR)
    out = [0.0] * n
    for _ in range(int(dur * 14)):
        s = int(rng.random() * (n - 800))
        amp = (0.2 + rng.random() * 0.8) * vel
        lp = 0.0
        for k in range(rng.randint(80, 400)):
            lp += 0.45 * ((rng.random() * 2 - 1) - lp)
            out[s + k] += lp * amp * math.exp(-k / 90) * 0.5
    return out


def mix(buf, start, samples, gain=1.0):
    i0 = int(start * SR)
    for i, v in enumerate(samples):
        if i0 + i < len(buf):
            buf[i0 + i] += v * gain


def room(buf, wet=0.28, scale=1.0):
    """Four combs and two allpasses: a small hall."""
    out = list(buf)
    for d, g in ((0.0297, 0.77), (0.0371, 0.74), (0.0411, 0.71), (0.0437, 0.69)):
        dl = int(d * SR * scale)
        line = [0.0] * dl
        idx = 0
        for i, x in enumerate(buf):
            y = line[idx]
            line[idx] = x + y * g
            idx = (idx + 1) % dl
            out[i] += y * wet * 0.5
    return out


def finish(buf, path, peak=0.8, tail=0.0, fade=0.12):
    n = len(buf) + int(tail * SR)
    buf = buf + [0.0] * (n - len(buf))
    m = max(abs(v) for v in buf) or 1.0
    k = peak / m
    f = int(fade * SR)
    for i in range(min(f, n)):
        buf[n - 1 - i] *= i / f
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    with wave.open(tmp.name, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v * k)) * 32767)) for v in buf))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-af", "areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse", "-c:a", "libvorbis", "-q:a", "4", path], check=True)
    os.unlink(tmp.name)


def seconds(notes):
    return max(s + d for _, s, d, *_ in notes) + 1.2


def play(notes, voice, wet=0.28, scale=1.0, extra=None, length=None):
    """notes: (name, start, dur[, vel]). voice(freq, dur, vel) -> samples."""
    buf = [0.0] * int(SR * (length or seconds(notes) + 0.8))
    for nt in notes:
        name, start, dur = nt[:3]
        vel = nt[3] if len(nt) > 3 else 1.0
        mix(buf, start, voice(hz(note(name)), dur, vel))
    for s, samples, g in (extra or []):
        mix(buf, s, samples, g)
    return room(buf, wet, scale)


# ---------------------------------------------------------------------------------------------
# Sets

def set_chimes(out):
    """D: bells and a soft pad, the chime idea in the same shape."""
    b = lambda f, d, v: bell(f, 2.0, v)
    notes = [("C5", 0, 0.1), ("E5", 0.07, 0.1), ("G5", 0.14, 0.1), ("C6", 0.21, 0.1)]
    finish(play(notes + [("C5", 0.34, 1.5, 0.8), ("G5", 0.34, 1.5, 0.6), ("E6", 0.34, 1.5, 0.4)], b, wet=0.35, scale=1.3), f"{out}/fanfare.ogg", tail=0.8, fade=0.5)
    finish(play([("G5", 0, 0.5), ("C6", 0.09, 0.6)], lambda f, d, v: bell(f, 1.2, v), wet=0.3), f"{out}/spend.ogg", tail=0.4)
    arp = [("C4", 0, 3), ("G4", 0.2, 3), ("C5", 0.4, 3), ("E5", 0.6, 3), ("G5", 0.8, 3), ("C6", 1.0, 3), ("E6", 1.2, 3, 0.7)]
    padn = [("C3", 0, 2.0, 0.9), ("G3", 0.2, 1.9), ("E4", 0.4, 1.8, 0.8)]
    buf = play(arp, lambda f, d, v: bell(f, 3.0, v * 0.7), wet=0.4, scale=1.5, length=5.0)
    pd = play(padn, lambda f, d, v: pad(f, d, 1.0, 1.4, v), wet=0.3, length=5.0)
    finish([a + b2 for a, b2 in zip(buf, pd)], f"{out}/awe.ogg", tail=0.4, fade=0.8)
    buf = play([("G4", 0, 2), ("D5", 0.28, 2, 0.8)], lambda f, d, v: bell(f, 2.2, v), wet=0.4, scale=1.4, length=3.2)
    pd = play([("G2", 0, 1.0), ("D3", 0.1, 0.9, 0.8)], lambda f, d, v: pad(f, d, 0.5, 1.0, v), wet=0.3, length=3.2)
    em = embers(2.5, 0.5, 17)
    em += [0.0] * (len(buf) - len(em))
    finish([a + b2 + e * 0.15 for a, b2, e in zip(buf, pd, em)], f"{out}/torch.ogg", tail=0.3, fade=0.6)



if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "assets", "sounds")
    os.makedirs(out, exist_ok=True)
    set_chimes(out)
    for name in ("fanfare", "spend", "awe", "torch"):
        os.replace(os.path.join(out, f"{name}.ogg"), os.path.join(out, f"hero-{name}.ogg"))
