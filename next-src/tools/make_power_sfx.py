# BUILDS THE POWERS' SOUNDS (0.68): python3 tools/make_power_sfx.py <folder with the source sounds> <kit folder> [out=public/sfx]
# Sources, all CC0: faxcorp "Electricity Game Sound Pack" + rubberduck "60 CC0 Sci-Fi SFX" (opengameart.org), Wyzowl "SFX Kit" (github.com/wyzowl/sfx-kit).
# The raw files can't go straight into the game, for three measured reasons this script fixes:
#   LATE     deathboom.wav is nearly silent for 0.4 s, then booms. Here every sound that marks a moment is cut so it is loud within ~20 ms,
#            and every build-up has its peak at a known time (PEAKS below, copied into game/audio.js), so the game can land it on the moment.
#   TOO DEEP 94-98% of the booms and the shield hum is under 150 Hz: a phone's speaker plays almost none of it. drive() bends the wave, which adds
#            the overtones the ear uses to hear a deep note on a small speaker; a mid-range layer does the rest.
#   LOOPS    a held power needs a loop with no click. loop() folds the end into the start, then writes a little extra, so any cut inside is seamless
import subprocess, sys, os, numpy as np
R = 44100; SRC, KIT = sys.argv[1], sys.argv[2]; OUT = sys.argv[3] if len(sys.argv) > 3 else 'public/sfx'; rng = np.random.default_rng(7)
def load(n, a=0, b=None, rate=1):   # a sound (or seconds a..b of it), at 1 = its own pitch
    f = next(p for p in (f'{SRC}/{n}', f'{KIT}/{n}.flac') if os.path.exists(p)); x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(int(R / rate)), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(float)
    r = 1 / rate; x = x[int(a * R * r):int(b * R * r) if b else None]; return x / (abs(x).max() + 1e-9)
def band(x, lo=0, hi=1e9):   # keep lo..hi Hz, soft edges
    F = np.fft.rfftfreq(len(x), 1 / R); g = 1 / (1 + (F / hi) ** 6) * (1 - 1 / (1 + (F / max(lo, 1e-3)) ** 6) if lo else 1); return np.fft.irfft(np.fft.rfft(x) * g, len(x))
drive = lambda x, k: np.tanh(x * k) / np.tanh(k)
def fade(x, a=.002, b=.05): x = x.copy(); n, m = int(a * R) + 1, int(b * R) + 1; x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m) ** 2; return x
def tail(x, s): return x * np.exp(-np.arange(len(x)) / R / s)
def mix(*L):   # (sound, volume, start s) laid over each other
    n = max(int(at * R) + len(x) for x, _, at in L); y = np.zeros(n)
    for x, v, at in L: i = int(at * R); y[i:i + len(x)] += x * v
    return y
def loop(x, cross=.25): n = int(cross * R); a, m, b = x[:n], x[n:-n], x[-n:]; t = np.linspace(0, np.pi / 2, n); y = np.concatenate([b * np.cos(t) + a * np.sin(t), m]); return y, len(y) / R
LOOPS = {}
PHONE = dict(almighty=.15, boom=.13, push=.12, stillend=.12, emberhit=.12, rushgo=.12, reflect0=.12, reflect1=.12, threadend=.12, embergo=.11, still=.09, humrush=.07, humward=.06, humcharge=.07)   # how loud each must be on a small speaker (its rms above 250 Hz)
def save(name, x, level=.16, is_loop=False):   # the same loudness for all (rms of the loudest 0.2 s), never clipped
    n = int(.2 * R); e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same').max()); x = x * level / e; pk = abs(x).max()
    if pk > .95: x = np.tanh(x / pk * 1.4) / np.tanh(1.4) * .95
    if name in PHONE: lo = band(x, 0, 250); hi = x - lo; m = int(.1 * R); h = np.sqrt(np.convolve(hi ** 2, np.ones(m) / m, 'same').max()); x = lo + hi * min(8, max(1, PHONE[name] / h)); pk = abs(x).max(); x = x if pk < .95 else np.tanh(x / pk * 1.6) / np.tanh(1.6) * .95
    if is_loop: L = len(x) / R; LOOPS[name] = round(L, 5); x = np.concatenate([x, x[:int(.25 * R)]])
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', f'{OUT}/{name}.mp3'], input=x.astype(np.float32).tobytes()); assert p.returncode == 0
boom = lambda k=3.2: drive(load('deathboom.wav', .43, 3.2), k)          # the blast, cut to the instant it hits
snap = lambda a, s: fade(load('snaploop.wav', a, a + s), .001, s * .4)   # a piece of electric crackle
crack = lambda s, n: fade(sum(np.roll(np.pad(tail(band(rng.normal(size=int(.03 * R)), 900, 7000), .006), (0, int(s * R) - int(.03 * R))), int(rng.uniform(0, .85) * s * R)) * rng.uniform(.3, 1) for _ in range(n)), .001, .05)
def fire(s, lo=120, hi=2600): x = band(rng.normal(size=int(s * R)), lo, hi); f = band(rng.normal(size=int(s * R)), 0, 14); return x / abs(x).max() * (1 + 2.2 * f / abs(f).max()).clip(.15)   # noise that flutters like a flame

roar = lambda s, k: tail(fire(s, 220, 3200), k)   # the mid-range body of a blast: the part a phone can play

# ---- THE RUSH: a burst when he goes, a tearing current while he runs, air when he lets go
save('rushgo', fade(mix((load('whoosh-medium-hard', .1), .8, 0), (tail(boom(), .35)[:R], .9, 0), (snap(2.6, .35), .5, .01), (load('turbo.wav', 2.9, 3.6), .35, .02)), b=.3), .19)
y, _ = loop(mix((band(load('turbo.wav', 1.2, 4.2), 250), .6, 0), (band(drive(load('bass-rumble-long', .9, 3.9), 4), 60, 900), .45, 0)), .5); save('humrush', y, .15, True)
save('rushend', fade(mix((load('zip-out-medium', rate=.6), .7, 0), (load('faller-1s-soft'), .8, 0)), b=.3), .10)
# ---- THE CHARGE (the loaded fist, the power-up, the super jump): one current that climbs with the bar, and a ring when it is full
y, _ = loop(load('charge.wav', 1.4, 3.7), .4); save('humcharge', drive(y / abs(y).max(), 1.8), .14, True)
save('full', fade(mix((load('powerup.wav', .24, 1.1), .9, 0), (load('shimmer-short-bright'), .7, 0), (load('impact-heavy-firm'), .5, 0)), b=.3), .15)
# ---- THE ALMIGHTY: the sphere closes round him, hums while it is held, and goes out
save('wardon', fade(mix((load('chargestart.wav', .32, 1.5), .8, 0), (load('sfx_18b.ogg'), .5, 0), (load('impact-deep-firm'), .7, 0)), .004, .5), .15)
y, _ = loop(np.tile(load('shieldloop.wav'), 3)[:int(2.6 * R)], .3); save('humward', drive(y / abs(y).max(), 3.5), .15, True)
save('almighty', fade(mix((boom(4), 1, 0), (roar(2.6, .55), .7, 0), (load('cinematic-thunder-massive', .3, 3.3), .55, 0), (load('cinematic-slam-massive', .06, 2.6), .5, 0), (load('whoosh-slow-hard', .3), .5, .03), (snap(3.4, .8), .3, .02)), b=1), .24)
save('reflect0', fade(mix((load('shieldhit.wav', .14, .95), 1, 0), (load('sfx_13a.ogg', .06), .55, 0)), b=.3), .17); save('reflect1', fade(mix((load('shieldhit.wav', .14, .95, 1.12), 1, 0), (load('sfx_13c.ogg', .06), .55, 0)), b=.3), .17)
# ---- THE PUSH: air drawn in (peak at .34 s = the moment it leaves his hand, PUSH_HIT), then the blow
save('gather', load('reverse-whoosh-short-strong'), .10); save('push', fade(mix((boom(4)[:int(1.5 * R)], .9, 0), (roar(1.2, .25), .6, 0), (load('impact-deep-hard'), .8, 0), (load('whoosh-medium-hard', .13), .7, .01)), b=.6), .21)
# ---- THE FIST: the swing of the power strike, and the burst at his knuckles
save('strike', fade(mix((load('whoosh-fast-hard', .05), 1, 0), (snap(2.7, .25), .5, 0), (load('swish-hard', .03), .5, 0)), b=.08), .15); save('boom', fade(mix((boom(5)[:int(1.7 * R)], 1, 0), (roar(1.4, .3), .7, 0), (load('cinematic-slam-big'), .7, 0), (load('impact-heavy-hard'), .8, 0), (snap(2.75, .4), .3, 0)), b=.6), .22)
for i, a in enumerate((2.72, 3.5, 4.2)): save(f'zap{i}', snap(a, .11), .07)
save('chain', fade(mix((snap(2.7, .5), 1, 0), (load('sfx_10a.ogg', .02), .5, 0)), b=.2), .12)
# ---- SPELLS. The word (peak .10 s, just before it leaves his hand), fire, the line, stopped time
save('cast', fade(mix((load('whoosh-fast-medium'), 1, 0), (load('shimmer-short-soft'), .5, .08)), b=.15), .08)
save('embergo', fade(mix((fire(.7) * np.exp(-np.arange(int(.7 * R)) / R / .22), 1, 0), (load('whoosh-medium-hard', .1), .8, 0), (tail(boom()[:int(.5 * R)], .15), .5, 0)), .004, .2), .15)
save('emberhit', fade(mix((tail(fire(1.1, 90, 4200), .25), 1, 0), (boom(4)[:int(.9 * R)], .7, 0), (load('impact-heavy-hard'), .6, 0), (crack(1.0, 34), .5, .04)), .001, .4), .18)
y, _ = loop(fire(2.6, 160, 1900) * .5 + crack(2.6, 46)[:int(2.6 * R)] * .7, .4); save('humburn', y, .09, True)
save('thread', fade(mix((load('zip-out-hard'), 1, 0), (snap(2.7, .25), .6, 0), (load('sfx_12c.ogg', .06), .4, .01)), b=.1), .14); y, _ = loop(load('snaploop.wav', .4, 2.9), .4); save('humthread', y, .08, True)
save('threadend', fade(mix((load('impact-deep-hard'), 1, 0), (load('impact-heavy-hard'), .7, 0), (snap(3.5, .2), .4, 0)), b=.3), .17)
save('still', fade(mix((load('faller-2s-strong'), .8, 0), (drive(load('bass-sub-drop-medium'), 3), .7, 0), (load('sfx_16b.ogg', .2), .5, .02), (load('impact-deep-soft'), .6, 0)), b=.6), .16)
save('stillrise', load('riser-1s-strong'), .11); save('stillend', fade(mix((boom(3.5)[:int(1.8 * R)], .9, 0), (roar(1.6, .35), .5, 0), (load('cinematic-thunder-big'), .7, 0), (load('shimmer-short-sparkle'), .5, .02), (load('whoosh-slow-medium', .3), .4, .02)), b=.8), .22)
save('tell', load('reverse-whoosh-medium-strong', rate=.75), .08)   # (a trooper's dark fist: lower)
save('dash', fade(mix((load('whoosh-fast-hard', .065), 1, 0), (load('whoosh-medium-soft', .1), .5, 0)), b=.1), .11); save('jump', fade(load('whoosh-fast-soft', .05), b=.06), .07); save('land', fade(mix((load('impact-deep-soft'), 1, 0), (load('foley-fabric-touch'), .6, 0)), b=.3), .11)
print('loop lengths for game/audio.js:', LOOPS)
