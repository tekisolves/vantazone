# BUILDS THE GUNS' SOUNDS (0.71): python3 tools/make_gun_sfx.py <source folder> <kit folder> [out=public/sfx]     (helpers and sources: make_power_sfx.py, all CC0)
# THE SHOT. The famous film blaster was a hammer on a steel cable: in a stiff wire high notes travel faster than low ones, so a knock arrives as a very
# quick fall, a "pew". ping() writes that fall itself (dispersion: each moment's note is lower than the last, on a 1/t^2 curve) instead of a plain
# siren sweep, which is what makes cheap lasers sound cheap. Under it: a crack (the air), a thump (the weight), the bolt moving (it is a machine).
import sys, os, re
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make_power_sfx.py')).read(); exec(src[:src.index('# ---- THE RUSH')])
PHONE.update({k: .13 for k in ('shot0', 'shot1', 'shot2', 'rifle0', 'rifle1', 'rifle2', 'rifle3')})
def ping(s, lo, hi, k, seed=0):
    t = np.arange(int(s * R)) / R; f = lo + (hi - lo) / (1 + t / k) ** 2; ph = 2 * np.pi * np.cumsum(f) / R; return (np.sin(ph) + .45 * np.sin(2.01 * ph + seed) + .22 * np.sin(3.02 * ph)) * np.exp(-t / (s * .28))
def crackle(s, lo=1500, hi=9000, d=.012): return tail(band(rng.normal(size=int(s * R)), lo, hi), d) * 3
def thump(s, f0, f1): t = np.arange(int(s * R)) / R; f = f1 + (f0 - f1) * np.exp(-t / .03); return drive(np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-t / (s * .3)), 2.4)
for i, p in enumerate((1, 1.06, .95)): save(f'shot{i}', fade(mix((ping(.26, 240 * p, 4600 * p, .016, i), .62, 0), (crackle(.12), .55, 0), (thump(.2, 260, 70), .8, 0), (load('mechanical-switch-heavy', rate=1.2 * p), .22, .03), (snap(2.7 + i * .5, .12), .22, 0)), .0008, .12), .15)
for i, p in enumerate((1, 1.05, .96, 1.02)): save(f'rifle{i}', fade(mix((ping(.20, 180 * p, 3300 * p, .013, i), .66, 0), (crackle(.10, 900, 7000, .014), .62, 0), (thump(.17, 210, 58), .95, 0), (load('mechanical-switch-light', rate=1.35 * p), .20, .022)), .0008, .09), .14)
for i, p in enumerate((1, 1.07)): save(f'hush{i}', fade(mix((ping(.16, 160 * p, 1500, .02, i), .4, 0), (band(crackle(.12, 300, 2400, .02), 0, 2400), .5, 0), (load('mechanical-switch-light', rate=p), .5, .01)), .001, .08), .06)
hiss = lambda s, a, d: band(rng.normal(size=int(s * R)), 2200, 9500) * np.minimum(1, np.arange(int(s * R)) / R / a) * np.exp(-np.maximum(0, np.arange(int(s * R)) / R - a) / d)
# out: the catch lets go, the pressure behind it escapes, glass slides on steel
save('cellout', fade(mix((load('mechanical-latch-heavy'), .9, 0), (hiss(.75, .03, .20), .16, .03), (load('mechanical-slider-light', rate=1.1), .55, .05)), .001, .2), .11)
# in: it slides home, locks, and the gun drinks (a short rise)
t = np.arange(int(.42 * R)) / R; rise = np.sin(2 * np.pi * np.cumsum(160 + 900 * (t / .42) ** 2) / R) * np.sin(np.pi * t / .42) ** .7
save('cellin', fade(mix((load('mechanical-slider-heavy', rate=1.3), .4, 0), (load('mechanical-latch-heavy', rate=.92), 1, .0), (load('impact-heavy-firm'), .45, .01), (rise, .22, .05), (load('charge.wav', 1.4, 1.9), .20, .06)), .001, .2), .13)
save('boltback', fade(mix((load('mechanical-slider-heavy', rate=1.25), .8, 0), (load('click-latch-firm'), .4, .06)), b=.1), .10)
save('boltgo', fade(mix((load('mechanical-lock-heavy', rate=1.1), 1, 0), (load('impact-heavy-firm'), .35, 0), (ping(.3, 300, 1400, .05), .16, .01)), b=.15), .13)
save('ready', fade(load('shimmer-short-soft'), b=.2), .05)
for i, r in enumerate((1.5, 1.8)): save(f'clink{i}', fade(mix((load('click-snap-firm', rate=r), .8, 0), (tail(np.sin(2 * np.pi * 2900 * r * np.arange(int(.25 * R)) / R), .05), .22, 0)), b=.1), .06)
