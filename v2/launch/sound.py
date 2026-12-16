# Score and sound effects for the film, synthesised from the event marks render.mjs wrote.
# Usage: python sound.py work/picture.marks.json work/sound.wav [seconds]
# Everything is generated here: no samples, no third-party audio.
import json, sys, wave
import numpy as np

SR = 48000
marks_path, out_path = sys.argv[1], sys.argv[2]
SECONDS = float(sys.argv[3]) if len(sys.argv) > 3 else 25.0
N = int(SR * SECONDS)
rng = np.random.default_rng(7)
marks = [(name, ms / 1000) for name, ms in json.load(open(marks_path))]
times = lambda name: [t for n, t in marks if n == name]
mix = np.zeros((N, 2))


def put(sig, at, pan=0.0, gain=1.0):
    """add a mono signal at `at` seconds; pan -1 (left) to 1 (right), equal power"""
    i = int(at * SR)
    sig = sig[: max(0, N - i)]
    a = (pan + 1) * np.pi / 4
    mix[i : i + len(sig), 0] += sig * np.cos(a) * gain
    mix[i : i + len(sig), 1] += sig * np.sin(a) * gain


def tone(freq, dur, decay, harmonics=(1.0,), attack=0.004):
    t = np.arange(int(dur * SR)) / SR
    s = sum(h * np.sin(2 * np.pi * freq * (k + 1) * t) for k, h in enumerate(harmonics))
    return s * np.exp(-t / decay) * np.minimum(1, t / attack)


def noise(dur, lo, hi):
    """band-limited noise whose band glides from lo to hi Hz: a whoosh"""
    n = int(dur * SR)
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    out = np.zeros(n)
    for k, c in enumerate(np.geomspace(lo, hi, 8)):  # eight bands, crossfaded in time
        band = np.fft.irfft(spec * np.exp(-0.5 * (np.log(np.maximum(f, 1) / c) / 0.25) ** 2), n)
        out += band * np.clip(1 - np.abs(np.linspace(0, 7, n) - k), 0, 1)
    return out * np.sin(np.linspace(0, np.pi, n)) ** 2


hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)

# ---- score: one chord per scene, changing on the cuts the picture makes ----
go, end = times('go'), times('end')[0]
CHORDS = [  # (start, notes) D major, warm and unhurried
    (0.0, [50, 57, 66, 69, 76]),           # Dmaj9: home
    (go[0], [47, 59, 62, 66, 73]),         # Bm9: the question
    ((go[0] + go[1]) / 2, [43, 59, 62, 66, 71]),  # Gmaj7: the answer
    (go[1], [52, 59, 64, 67, 74]),         # Em9: people
    (go[2], [45, 57, 62, 64, 71]),         # Asus: time, leaning home
    (end, [38, 50, 57, 66, 69, 74]),       # D: the mark
]
t = np.arange(N) / SR
for i, (start, notes) in enumerate(CHORDS):
    stop = CHORDS[i + 1][0] if i + 1 < len(CHORDS) else SECONDS + 2
    env = np.clip((t - start + 0.3) / 0.9, 0, 1) * np.clip((stop + 0.9 - t) / 1.2, 0, 1)
    for j, m in enumerate(notes):
        for det, pan in ((-0.0025, -0.5), (0.0025, 0.5)):  # two detuned voices, spread
            voice = np.sin(2 * np.pi * hz(m) * (1 + det) * t + j) * env * (0.04 if j else 0.07)
            a = (pan + 1) * np.pi / 4
            mix[:, 0] += voice * np.cos(a)
            mix[:, 1] += voice * np.sin(a)
    # soft plucked eighths over the chord, resting on the end card
    if start < end:
        step, k, at = 0.3125, 0, start
        while at < min(stop, end) - 0.05:
            m = notes[1:][(k * 2) % (len(notes) - 1)] + 12
            put(tone(hz(m), 0.9, 0.22, (1, 0.35, 0.1)), at, pan=0.45 * (-1) ** k, gain=0.05 + 0.02 * (k % 4 == 0))
            k += 1
            at += step
put(tone(hz(86), 3.5, 1.1, (1, 0.4, 0.15)), end + 0.12, gain=0.16)  # the mark rings
put(tone(hz(74), 3.5, 1.4, (1, 0.3)), end + 0.12, gain=0.14)
put(tone(hz(81), 3.0, 1.0, (1, 0.3)), end + 0.76, pan=0.2, gain=0.08)  # "Beta em breve"

# ---- sound effects, straight from the marks ----
for at in times('tap'):  # glass tick
    put(tone(1568, 0.5, 0.07, (1, 0.5, 0.2), attack=0.001), at, gain=0.16)
    put(tone(3136, 0.2, 0.03, attack=0.001), at, gain=0.06)
for k, at in enumerate(times('key')):  # typing: tiny, slightly varied
    put(tone(2200 + 500 * rng.random(), 0.05, 0.008, attack=0.0005), at, pan=-0.2 + 0.4 * rng.random(), gain=0.035)
for at in times('go'):  # route change
    put(noise(0.45, 500, 4000), at - 0.12, gain=0.10)
for at in times('move'):  # camera
    put(noise(0.8, 180, 900), at, gain=0.09)
for at in times('say'):  # a line arrives
    put(tone(hz(93), 0.8, 0.25, (1, 0.2)), at + 0.03, pan=0.15, gain=0.035)
put(noise(0.7, 3000, 300), end - 0.35, gain=0.12)  # the window falls into the mark

# ---- space, fades, level ----
ir = rng.standard_normal((int(1.6 * SR), 2)) * np.exp(-np.arange(int(1.6 * SR)) / (0.35 * SR))[:, None]
L = N + len(ir) - 1
wet = np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], L) * np.fft.rfft(ir[:, c], L), L)[:N] for c in (0, 1)], axis=1)
mix = mix + wet * (0.18 * np.abs(mix).max() / np.abs(wet).max())
mix *= np.minimum(1, t / 0.04)[:, None] * np.clip((SECONDS - t) / 1.6, 0, 1)[:, None] ** 1.5
mix *= 0.7 / np.abs(mix).max()  # headroom only: loudness is set by ffmpeg's loudnorm when muxing

with wave.open(out_path, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out_path, f'{SECONDS:.2f}s', 'marks', len(marks))
