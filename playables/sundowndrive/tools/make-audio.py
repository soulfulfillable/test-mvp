#!/usr/bin/env python3
"""Bakes Sundown Drive's own sounds to files (no runtime synthesis in the game).
Run: python3 tools/make-audio.py   → audio/*.ogg + *.mp3 (needs numpy + ffmpeg). Everything here is original, CC0."""
import numpy as np, wave, subprocess, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'audio')
rng = np.random.default_rng(7)

def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.0
    for i, v in enumerate(x): s = a * s + (1 - a) * v; y[i] = s
    return y
def highpass(x, fc): return x - lowpass(x, fc)
def loopify(x, n_fade):
    """crossfade the tail into the head so the loop has no click"""
    body = x[:-n_fade].copy(); t = np.linspace(0, 1, n_fade)
    body[:n_fade] = body[:n_fade] * np.sqrt(t) + x[-n_fade:] * np.sqrt(1 - t)
    return body
def norm(x, peak=0.9): return x / (np.max(np.abs(x)) + 1e-9) * peak
def save(name, x, loop=False):
    x = np.clip(x, -1, 1); p = os.path.join(OUT, name + '.wav')
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    if loop:   # loops ship as 22 kHz .wav: mp3/ogg padding would click at the loop point
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-ar', '22050', p + '.tmp.wav'], check=True); os.replace(p + '.tmp.wav', p)
    else:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libmp3lame', '-q:a', '4', os.path.join(OUT, name + '.mp3')], check=True); os.remove(p)

# --- engine: a V8-ish burble. 4 s, whole number of firing cycles so it loops exactly; the game changes playbackRate.
def engine():
    dur = 2.0; n = int(SR * dur); t = np.arange(n) / SR
    f0 = 41.0                                    # crank fundamental (cycles fit: 41*2 = 82 whole cycles)
    x = np.zeros(n)
    for h, amp in [(1, .55), (2, 1.0), (3, .5), (4, .75), (5, .3), (6, .42), (8, .25), (10, .14), (12, .1), (16, .06)]:
        x += amp * np.sin(2 * np.pi * f0 * h * t + rng.uniform(0, 6.28))
    # uneven firing: every other pulse a bit stronger → the lumpy idle character (period = 2 cycles, still loops)
    lump = 1 + .28 * np.sin(2 * np.pi * f0 / 2 * t) + .12 * np.sin(2 * np.pi * f0 * 1.5 * t + 1)
    x = np.tanh(x * lump * .9)
    hiss = highpass(lowpass(rng.standard_normal(n + 4000), 2600), 500)
    hiss = loopify(hiss, 4000) * (0.5 + 0.5 * np.maximum(0, np.sin(2 * np.pi * f0 * 2 * t))) * .1
    return norm(lowpass(x + hiss, 3800), .85)

def wind():
    n = int(SR * 4.0); f = 8000
    x = rng.standard_normal(n + f)
    a = lowpass(x, 420); b = highpass(lowpass(x, 1500), 600) * .35
    y = loopify(a + b, f); t = np.arange(len(y)) / len(y)
    y *= 1 + .18 * np.sin(2 * np.pi * 2 * t) + .1 * np.sin(2 * np.pi * 5 * t + 1)   # whole cycles over the loop
    return norm(y, .8)

def skid():
    n = int(SR * 1.5); f = 5000; t = np.arange(n + f) / SR
    x = rng.standard_normal(n + f)
    scr = highpass(lowpass(x, 3200), 1100)
    squeal = np.sin(2 * np.pi * 1180 * t + 6 * np.sin(2 * np.pi * 7 * t)) * .22 + np.sin(2 * np.pi * 1730 * t + 4 * np.sin(2 * np.pi * 11 * t)) * .1
    y = loopify(scr * (.8 + .2 * np.sin(2 * np.pi * 23 * t)) + squeal * (.6 + .4 * lowpass(np.abs(x), 6)), f)
    return norm(y, .7)

def gravel():
    n = int(SR * 1.5); f = 5000
    x = rng.standard_normal(n + f)
    grains = (rng.random(n + f) > .992) * rng.uniform(.4, 1, n + f)
    y = lowpass(x, 700) * .6 + lowpass(highpass(grains * 40, 300), 4000)
    return norm(loopify(y, f), .75)

def whoosh():
    n = int(SR * .55); t = np.arange(n) / SR
    x = rng.standard_normal(n); env = np.exp(-((t - .2) / .11) ** 2)
    # sweep the brightness: mix three bands with moving weights
    lo, mid, hi = lowpass(x, 500), highpass(lowpass(x, 1800), 500), highpass(lowpass(x, 5000), 1800)
    k = np.clip(t / .5, 0, 1)
    return norm((lo * (1 - k) + mid * np.sin(np.pi * k) * 1.2 + hi * k * .8) * env, .8)

def thump():
    n = int(SR * .35); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * (95 * np.exp(-t * 9) + 45) * t) * np.exp(-t * 11) + lowpass(rng.standard_normal(n), 900) * np.exp(-t * 30) * .6
    return norm(x, .85)

def pickup():      # two quick rising notes with a soft bell tail
    n = int(SR * .5); t = np.arange(n) / SR; x = np.zeros(n)
    for f, t0 in [(880, 0), (1318.5, .09)]:
        tt = np.maximum(t - t0, 0); e = np.exp(-tt * 9) * (t >= t0)
        x += (np.sin(2 * np.pi * f * tt) + .35 * np.sin(2 * np.pi * f * 2 * tt) + .12 * np.sin(2 * np.pi * f * 3.01 * tt)) * e
    return norm(x, .7)

def crash():       # a heavy hit: low body, a crunch of noise, bits settling
    n = int(SR * 1.1); t = np.arange(n) / SR
    body = np.sin(2 * np.pi * (70 * np.exp(-t * 6) + 38) * t) * np.exp(-t * 5)
    crunch = highpass(lowpass(rng.standard_normal(n), 2600), 250) * np.exp(-t * 7) * (1 + .6 * np.sin(2 * np.pi * 31 * t))
    bits = (rng.random(n) > .9985) * rng.uniform(.3, 1, n); bits = lowpass(highpass(bits * 30, 800), 5000) * np.exp(-np.maximum(t - .15, 0) * 4) * (t > .15)
    return norm(np.tanh((body * 1.2 + crunch * .9) * 1.6) + bits * .5, .9)

os.makedirs(OUT, exist_ok=True)
save('pickup', pickup()); save('crash', crash())
save('engine', engine(), True); save('wind', wind(), True); save('skid', skid(), True); save('gravel', gravel(), True)
save('whoosh', whoosh()); save('thump', thump())
