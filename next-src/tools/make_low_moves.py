# LOW MOVES (0.103): the clips the free packs don't have, posed here by hand on the game's own skeleton: a low round kick, a spinning leg
# sweep, a low guard, and the leg buckling when one lands. They start and end in the captured fighting stance (M_Jab, first frame), so
# they flow into the captured blows.
#   python3 next-src/tools/make_low_moves.py        (writes next-src/public/anims_low.glb)
# HOW TO CHANGE A MOVE: each clip below is a list of KEY POSES. Metres and degrees, he faces +z, his left is +x:
#   t    seconds             hip   (left, up, forward) of his hips      yaw  hips turned to his left       pitch / roll  hips lean forward / to his left
#   bend (forward, left, turn) shared by the three spine bones          L, R  where each ankle is (left, up, forward)
#   Lt, Rt  (toes turned to his left, heel lifted)     Lf, Rf  0 = the shoe is set by Lt / Rt, 1 = it follows the shin (a kicking foot)
#   lh, rh  where each hand is, measured from the hips and turning with them (left, up, forward)
#   le, re  (optional) which way each elbow points      lf, rf  (optional) which way the fingers point      lp, rp  (optional) which way the palm faces
#   hands with world=True are measured from the hips but do NOT turn with them: the target stays the target while the body winds up and lets go
# Anything a key leaves out is filled in smoothly from the keys round it.
import json, struct, os
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation as R, Slerp
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = HERE + '/../public/anims_m.glb'; OUT = HERE + '/../public/anims_low.glb'; FPS = 30

FL, FR = (.22, .11, .19), (-.13, .11, -.37)                       # the stance's feet
STANCE = dict(hip=(0, .80, -.04), yaw=0, pitch=0, roll=0, bend=(0, 0, 0), L=FL, R=FR, Lt=(0, 0), Rt=(0, 0), Lf=0, Rf=0, lh=(.15, .55, .41), rh=(-.28, .53, .19))
CLIPS = {
  # rear leg, hips turning over, shin height; the support foot pivots
  'M_Low_Kick': [dict(t=0, **STANCE),
    dict(t=.15, hip=(.03, .73, -.05), yaw=-14, bend=(10, 0, -6), R=(-.15, .15, -.38), Rt=(0, 25), rh=(-.26, .50, .25)),
    dict(t=.29, hip=(.09, .74, .03), yaw=28, roll=6, bend=(8, 4, -4), L=(.22, .11, .19), Lt=(25, 4), R=(-.52, .34, .10), Rf=1, lh=(.10, .55, .36), rh=(-.42, .32, .10)),
    dict(t=.40, hip=(.12, .74, .07), yaw=72, roll=0, pitch=-6, bend=(4, 6, -10), Lt=(62, 6), R=(-.02, .30, .82), Rf=1, lh=(.05, .55, .33), rh=(-.46, .16, -.06)),
    dict(t=.49, hip=(.12, .74, .07), yaw=88, pitch=-4, bend=(6, 4, -8), Lt=(70, 6), R=(.30, .32, .72), Rf=1, rh=(-.45, .15, -.05)),
    dict(t=.64, hip=(.08, .76, .03), yaw=44, bend=(8, 0, -2), Lt=(38, 3), R=(-.16, .36, .26), Rf=.6, lh=(.12, .55, .38), rh=(-.34, .42, .14)),
    dict(t=.82, R=(-.13, .13, -.32), Rt=(0, 10), Rf=0, Lt=(4, 0), yaw=4), dict(t=.95, **STANCE)],
  # drops onto the lead foot and goes all the way round, the other leg out straight at ankle height
  'M_Low_Sweep': [dict(t=0, **STANCE),
    dict(t=.18, hip=(.08, .55, -.02), yaw=-16, pitch=10, bend=(18, 0, -10), R=(-.30, .14, -.42), Rt=(-10, 25), lh=(.22, .30, .34), rh=(-.34, .28, .16)),
    dict(t=.36, hip=(.10, .41, .02), yaw=14, pitch=16, bend=(22, 0, -8), L=(.17, .13, .15), Lt=(20, 22), R=(-.68, .13, -.02), Rf=.5, lh=(.32, .16, .30), rh=(-.46, .22, -.02)),
    dict(t=.54, hip=(.12, .39, .06), yaw=62, pitch=14, bend=(20, 4, -10), L=(.17, .14, .15), Lt=(70, 28), R=(.02, .12, .86), Rf=.5, lh=(.40, .14, .20), rh=(-.48, .30, -.16)),
    dict(t=.68, hip=(.14, .40, .08), yaw=140, pitch=14, bend=(20, 4, -10), Lt=(150, 28), R=(.86, .12, .30), Rf=.5, lh=(.38, .18, .22), rh=(-.46, .30, -.14)),
    dict(t=.86, hip=(.10, .47, .04), yaw=246, pitch=12, bend=(18, 0, -6), Lt=(250, 24), L=(.19, .13, .17), R=(.42, .14, -.46), Rf=.3, lh=(.26, .34, .32), rh=(-.36, .38, .06)),
    dict(t=1.04, hip=(.04, .64, -.02), yaw=334, pitch=6, bend=(10, 0, -2), Lt=(338, 8), L=FL, R=(-.13, .12, -.38), Rt=(350, 12), Rf=0, lh=(.17, .5, .40), rh=(-.30, .49, .17)),
    dict(t=1.25, **{**STANCE, 'yaw': 360, 'Lt': (360, 0), 'Rt': (360, 0)})],
  # sinks behind his forearms: the front one covers the shin and knee, the other his chin
  'M_Low_Block': [dict(t=0, **STANCE),
    dict(t=.12, hip=(.02, .52, -.09), yaw=4, pitch=14, bend=(20, 0, 4), L=(.22, .11, .22), R=(-.18, .17, -.36), Rt=(0, 32), lh=(.13, .03, .46), rh=(-.10, .30, .40)),
    dict(t=.5, hip=(.02, .50, -.10), yaw=4, pitch=14, bend=(22, 0, 4), L=(.22, .11, .22), R=(-.18, .18, -.36), Rt=(0, 34), lh=(.13, .02, .46), rh=(-.10, .29, .40)),
    dict(t=1.0, hip=(.02, .505, -.10), yaw=4, pitch=14, bend=(21, 0, 4), L=(.22, .11, .22), R=(-.18, .18, -.36), Rt=(0, 34), lh=(.13, .02, .46), rh=(-.10, .295, .40))],
  # the front leg is kicked out from under him: the knee gives, he folds over it, catches himself
  'M_Hit_Leg': [dict(t=0, **STANCE),
    dict(t=.09, hip=(.05, .68, -.06), yaw=-10, pitch=10, roll=9, bend=(16, 8, -4), L=(.10, .14, .04), Lt=(-28, 14), lh=(.30, .22, .34), rh=(-.44, .44, .10)),
    dict(t=.24, hip=(.07, .56, -.10), yaw=-14, pitch=16, roll=12, bend=(26, 10, -6), L=(.08, .15, .0), Lt=(-34, 26), R=(-.16, .11, -.40), lh=(.26, .06, .32), rh=(-.48, .32, .06)),
    dict(t=.48, hip=(.04, .66, -.07), yaw=-6, pitch=10, roll=5, bend=(16, 4, -2), L=(.17, .12, .10), Lt=(-14, 8), lh=(.20, .32, .38), rh=(-.38, .42, .12)),
    dict(t=.80, **STANCE)],
}

# THE FIGHTING STANCE (0.104), never still: the weight rides between the feet on soft knees (hips back and forth once a loop, a small bounce four
# times), the hips and shoulders answer each other, the hands circle a beat behind. The eyes stay level: that is what makes it read as balance.
# It starts and ends in the stance every blow starts and ends in, so nothing pops between them.
def stance(T=2.4, n=48):
    K = []; s = lambda t, times, late=0: np.sin(2 * np.pi * (t / T * times - late)) - np.sin(-2 * np.pi * late)
    for i in range(n + 1):
        t = i * T / n; sway, bob, roll = s(t, 1), (1 - np.cos(2 * np.pi * t / T * 4)) / 2 * (1 + .35 * np.sin(2 * np.pi * t / T)), s(t, 2, .1)
        K.append(dict(STANCE, t=t, hip=(.018 * roll, .805 - .032 * bob, -.04 + .050 * sway), yaw=5 * s(t, 1, .08), pitch=1.6 * sway, roll=1.1 * roll, bend=(1.5 * bob - 1.6 * sway, -1.0 * roll, -6.5 * s(t, 1, .16)),
            R=(-.13, .125 + .012 * bob, -.37), Rt=(0, 9 + 7 * bob), lh=(.15 + .010 * s(t, 2, .2), .55 - .016 * s(t, 4, .15) * .5, .41 + .016 * s(t, 2, .3)), rh=(-.28 + .008 * s(t, 2, .3), .53 - .014 * s(t, 4, .22) * .5, .19 + .012 * s(t, 2, .4))))
    return K
CLIPS['M_Stance_Loop'] = stance()
# 0.106 TWO MORE WAYS TO STAND. The blows are the same; what changes is who he looks like while he waits. All three keep the left foot in front and the weight
# between the feet, so every blow can start from any of them.
# THE INTERCEPTOR: side on, tall, light on his toes, the front hand low and loose and reaching for you, the other by his jaw. Quick little bounces
def interceptor(T=2.0, n=60):
    K = []; s = lambda t, times, late=0: np.sin(2 * np.pi * (t / T * times - late)) - np.sin(-2 * np.pi * late)
    for i in range(n + 1):
        t = i * T / n; hop = abs(np.sin(np.pi * t / T * 5)) ** 1.4 * (1 if (t / T) < .8 else .45); drift = s(t, 1)
        K.append(dict(world=True, t=t, hip=(.01 * s(t, 2), .845 + .026 * hop, -.05 + .042 * drift), yaw=-20 + 4 * drift, pitch=1, roll=1.5 * s(t, 2, .1), bend=(2 - 2 * hop, 0, -6 + 4 * s(t, 1, .12)),
            L=(.15, .125 + .006 * hop, .20), Lt=(2, 6 + 6 * hop), R=(-.10, .145 + .010 * hop, -.34), Rt=(-14, 22 + 8 * hop), Lf=0, Rf=0,
            lh=(.03 + .020 * s(t, 3, .1), .20 + .022 * s(t, 2, .2), .47 + .018 * s(t, 3, .3)), le=(.6, -1, -.2), lf=(-.05, -.12, 1), lp=(-.85, -.4, 0), rh=(-.13 + .010 * s(t, 2, .3), .565 + .012 * s(t, 4, .2) * .5, .17), re=(-.7, -1, .1), rf=(.25, .85, .45), rp=(.9, .1, -.3)))
    return K
# THE OPEN HAND: wide and low, chest open, the front palm out before his face, the back one drawn in by his ribs. Slow, heavy breath; nothing hurries him
def openhand(T=3.0, n=60):
    K = []; s = lambda t, times, late=0: np.sin(2 * np.pi * (t / T * times - late)) - np.sin(-2 * np.pi * late)
    for i in range(n + 1):
        t = i * T / n; breath = (1 - np.cos(2 * np.pi * t / T)) / 2; sway = s(t, 1, .1)
        K.append(dict(world=True, t=t, hip=(.022 * s(t, 1), .695 - .022 * breath, -.05 + .026 * sway), yaw=10 + 3 * sway, pitch=5, roll=1.2 * s(t, 1), bend=(6 - 5 * breath, 0, -4 + 3 * s(t, 1, .2)),
            L=(.27, .11, .30), Lt=(12, 0), R=(-.27, .115, -.44), Rt=(-18, 4 + 3 * breath), Lf=0, Rf=0,
            lh=(.10 + .016 * s(t, 1, .2), .545 + .020 * s(t, 2, .15), .53 + .012 * sway), le=(.8, -1, 0), lf=(-.10, .80, .55), lp=(-.45, -.1, .85), rh=(-.27 + .010 * s(t, 1, .3), .27 + .018 * s(t, 2, .3), .20 + .010 * sway), re=(-1, -.5, -.5), rf=(.30, .15, .95), rp=(.45, .85, 0)))
    return K
CLIPS['M_Stance2_Loop'] = interceptor(); CLIPS['M_Stance3_Loop'] = openhand()
# ---- 0.105 THE LANCE (game/art.js), from karate's reverse thrust. Studied: a front stance is about two shoulder widths long with 60 percent of the weight on
# the front foot; the power runs hip, back, shoulder, forearm, hand, one after the other (Hariri et al. 2023; Stull and Barham). So the hips are always a few
# hundredths of a second ahead of the hand, and his middle never leaves the space between his feet.
# LEAD: the open hand held out like a sight. REAR: the knife hand drawn back beside his ear.
WL, WR = (.20, .11, .40), (-.19, .11, -.53)                       # the long stance: 93 cm from foot to foot
A = dict(world=True)
AIMING = dict(A, L=WL, R=WR, Lt=(4, 0), Rt=(-12, 4), lh=(-.02, .50, .60), le=(.5, -1, .1), lf=(0, .82, .57), lp=(-.75, -.2, .55), rh=(-.27, .60, -.27), re=(-.75, .25, -1), rf=(.18, .02, 1), rp=(.95, -.25, -.1))
CLIPS['M_Art_Draw'] = [dict(t=0, **STANCE, **A, le=(.4, -1, 0), re=(-.5, -1, 0), lf=(0, .8, .6), lp=(-.9, 0, .2), rf=(.2, .8, .5), rp=(.9, 0, .2)),
    # both hands sweep down and out and gather low, the weight sinking, the feet starting to slide
    dict(t=.13, hip=(.01, .74, -.05), yaw=8, pitch=4, bend=(10, 0, 8), L=(.21, .11, .24), R=(-.15, .11, -.42), lh=(.34, .14, .30), le=(1, -.3, -.2), lf=(.5, -.5, .7), lp=(-.3, .9, .3), rh=(-.34, .12, .22), re=(-1, -.3, -.3), rf=(-.4, -.5, .7), rp=(.3, .9, .3)),
    # they rise and cross before his heart, one circle, the back opening
    dict(t=.27, hip=(.00, .68, -.08), yaw=-6, pitch=3, bend=(6, 0, -6), L=(.205, .11, .33), R=(-.17, .11, -.48), lh=(-.08, .36, .36), le=(.8, -.7, .1), lf=(-.5, .8, .2), lp=(-.2, 0, 1), rh=(-.02, .46, .26), re=(-1, -.4, 0), rf=(.4, .9, .1), rp=(.3, 0, 1)),
    # and part: one goes out to the target, the other is drawn back past the ear like a bowstring
    dict(t=.42, hip=(-.01, .635, -.115), yaw=-20, pitch=3, bend=(3, 0, -20), **{**AIMING, 'lh': (-.02, .47, .57), 'rh': (-.24, .60, -.20)}),
    dict(t=.55, hip=(-.01, .625, -.12), yaw=-22, pitch=3, bend=(3, 0, -22), **AIMING)]
def hold(T=1.0, n=30, tremble=.006):                              # loaded: he sinks and winds a little further, and the strain shakes him
    K = []; r = np.random.RandomState(4)
    for i in range(n + 1):
        t = i * T / n; b = (1 - np.cos(2 * np.pi * t / T)) / 2; j = r.uniform(-1, 1, 6) * tremble * (0 if i in (0, n) else 1)
        K.append(dict(AIMING, t=t, hip=(-.01, .622 - .018 * b, -.12 - .012 * b), yaw=-22 - 3 * b, pitch=3 + b, roll=j[5] * 90, bend=(3 + 2 * b, 0, -22 - 4 * b), lh=(-.02 + j[0] * .6, .50 + j[1] * .6, .60 + .01 * b), rh=(-.27 + j[2], .60 + j[3], -.27 - .025 * b + j[4])))
    return K
CLIPS['M_Art_Hold_Loop'] = hold()
# the release: hips, back, shoulder, hand. The front hand snaps home in front of his face, upright, one hand of a prayer: it holds the word shut
PRAY = dict(lh=(.03, .53, .27), le=(.7, -1, .1), lf=(-.12, 1, .08), lp=(-1, -.05, 0))
THRUST = dict(rh=(.01, .50, .66), re=(-.6, -1, .1), rf=(0, .02, 1), rp=(.75, -.65, 0))
CLIPS['M_Art_Strike'] = [dict(t=0, hip=(-.01, .61, -.13), yaw=-26, pitch=4, bend=(5, 0, -26), **AIMING),
    dict(t=.045, hip=(.01, .60, -.02), yaw=14, bend=(4, 0, -24), rh=(-.26, .54, -.12), re=(-.8, -.4, -.8), lh=(.00, .52, .50)),
    dict(t=.10, hip=(.03, .60, .06), yaw=52, pitch=5, bend=(7, 0, 14), Lt=(6, 0), Rt=(10, 16), **PRAY, **THRUST),
    dict(t=.15, hip=(.03, .59, .085), yaw=60, pitch=7, bend=(10, 0, 22), Rt=(14, 20), rh=(.02, .49, .69), lh=(.03, .54, .25)),   # a little past it
    dict(t=.26, hip=(.03, .605, .055), yaw=53, pitch=4, bend=(6, 0, 15), Rt=(10, 14), **PRAY, **THRUST),                       # and it settles, once
    dict(t=.46, hip=(.03, .605, .05), yaw=52, pitch=4, bend=(6, 0, 14), Rt=(10, 14), L=WL, R=WR, **PRAY, **THRUST),
    dict(t=.66, hip=(.02, .70, .0), yaw=22, pitch=2, bend=(4, 0, 4), L=(.21, .12, .30), R=(-.16, .12, -.45), rh=(-.20, .52, .34), lh=(.10, .54, .36)),
    dict(t=.90, **STANCE, world=True, le=(.4, -1, 0), re=(-.5, -1, 0), lf=(0, .8, .6), lp=(-.9, 0, .2), rf=(.2, .8, .5), rp=(.9, 0, .2))]
def anchor(T=.6, n=18):                                            # the beam runs: it pushes back, he leans into it and the whole of him shivers
    K = []; r = np.random.RandomState(9)
    for i in range(n + 1):
        t = i * T / n; b = np.sin(2 * np.pi * t / T); j = r.uniform(-1, 1, 5) * (0 if i in (0, n) else 1)
        K.append(dict(A, t=t, hip=(.03, .600 + .004 * b, .05 + .006 * j[0]), yaw=52 + 1.2 * j[1], pitch=4.5 + .8 * b, roll=.8 * j[2], bend=(7 + b, 0, 14 + 1.5 * j[1]), L=WL, R=WR, Lt=(4, 0), Rt=(10, 14), Lf=0, Rf=0,
            **{**PRAY, 'lh': (.03 + .003 * j[3], .53, .27)}, **{**THRUST, 'rh': (.01 + .005 * j[4], .50 + .005 * j[3], .66 - .010 * abs(j[0]))}))
    return K
CLIPS['M_Art_Beam_Loop'] = anchor()
# ---- the skeleton, from the captured clips
b = open(SRC, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); BIN = b[28 + n:]; N = J['nodes']; name = [x['name'] for x in N]
def acc(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; return np.frombuffer(BIN, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c).astype(float)
PAR = {N[c]['name']: x['name'] for x in N for c in x.get('children', [])}
REST = {x['name']: (np.array(x.get('translation', [0, 0, 0]), float), R.from_quat(x.get('rotation', [0, 0, 0, 1]))) for x in N}
jab = next(a for a in J['animations'] if a['name'] == 'M_Jab'); BASE = dict(REST)
for c in jab['channels']:
    nm = name[c['target']['node']]; v = acc(jab['samplers'][c['sampler']]['output'])[0]
    BASE[nm] = (v, BASE[nm][1]) if c['target']['path'] == 'translation' else (BASE[nm][0], R.from_quat(v))
def fk(loc):
    P, Q = {}, {}
    def w(k):
        if k in P: return
        t, q = loc[k]
        if k in PAR: w(PAR[k]); P[k] = P[PAR[k]] + Q[PAR[k]].apply(t); Q[k] = Q[PAR[k]] * q
        else: P[k], Q[k] = t.copy(), q
    for k in loc: w(k)
    return P, Q
P0, Q0 = fk(BASE); Y = lambda d: R.from_euler('y', d, degrees=True)
unit = lambda v: v / (np.linalg.norm(v) or 1)
def basis(y, x): y = unit(y); x = unit(x - y * (x @ y)); return R.from_matrix(np.stack([x, y, np.cross(x, y)], 1))   # a bone lies along its own y and hinges round its own x
def two_bone(a, target, l1, l2, hinge):   # -> the turns of the two bones. hinge = which way the axis of the knee or elbow points
    d = target - a; L = np.linalg.norm(d); m = min(L, (l1 + l2) * .995); u = d / L; h = unit(hinge - u * (hinge @ u))
    A = np.arccos(np.clip((l1 * l1 + m * m - l2 * l2) / (2 * l1 * m), -1, 1)); B = np.pi - np.arccos(np.clip((l1 * l1 + l2 * l2 - m * m) / (2 * l1 * l2), -1, 1))
    up = R.from_rotvec(-h * A).apply(u); lo = R.from_rotvec(h * B).apply(up); return basis(up, h), basis(lo, h), a + up * l1 + lo * l2
# the hinge that this leg or arm has in the stance, so nothing twists as a clip begins
HINGE = {k: Q0[k].apply([1, 0, 0]) for k in ['thigh_l', 'thigh_r', 'upperarm_l', 'upperarm_r']}
OUT_ROT = {k: basis(Q0[k].apply([0, 1, 0]), HINGE[k]).inv() * Q0[k] for k in HINGE}
OPT = ['le', 're', 'lf', 'rf', 'lp', 'rp']
def bake(keys):
    end = keys[-1]['t']; T = np.linspace(0, end, int(round(end * FPS)) + 1); C = {}
    for k, v in STANCE.items():
        ks = [q for q in keys if k in q] or [dict(t=0, **{k: v})]; t = [q['t'] for q in ks]; V = np.array([np.atleast_1d(q[k]) for q in ks], float); C[k] = PchipInterpolator(t, V)(T) if len(t) > 1 else np.repeat(V, len(T), 0)
    for k in OPT:
        ks = [q for q in keys if k in q]
        if ks: t = [q['t'] for q in ks]; V = np.array([q[k] for q in ks], float); C[k] = PchipInterpolator(t, V)(T) if len(t) > 1 else np.repeat(V, len(T), 0)
    # 0.108 a wrist goes from one turn to the next the short way round, evenly. (Easing the direction of the fingers and of the palm each on its own let the two
    # cross on the way, and the hand whipped round 200 degrees in 80 ms: no wrist does that)
    HAND = {}
    for s, m in (('l', 1), ('r', -1)):
        ks = [q for q in keys if s + 'f' in q and s + 'p' in q]
        if len(ks) > 1: t = np.array([q['t'] for q in ks]); u = T.clip(t[0], t[-1]); i = np.clip(np.searchsorted(t, u, 'right') - 1, 0, len(t) - 2); d = t[i + 1] - t[i]; x = (u - t[i]) / d; e = np.where(d > .12, .5 * x + .5 * x * x * (3 - 2 * x), x); HAND[s] = Slerp(t, R.concatenate([basis(unit(np.array(q[s + 'f'], float)), np.array(q[s + 'p'], float) * m) for q in ks]))(t[i] + e * d)
    fixed = bool(keys[0].get('world')); F = []; top = 0
    for i in range(len(T)):
        c = {k: v[i] for k, v in C.items()}; yaw = c['yaw'][0]; Yw = Y(yaw); loc = dict(BASE)
        lean = Yw * R.from_euler('xz', [c['pitch'][0], -c['roll'][0]], degrees=True)      # (forward, then to his left)
        qp = lean * Q0['pelvis']; loc['pelvis'] = (np.array([c['hip'][0], -c['hip'][2], c['hip'][1]]), Q0[PAR['pelvis']].inv() * qp)
        for s in ['spine_01', 'spine_02', 'spine_03']:                                   # the bend is shared out, each about the hips' own axes
            P, Q = fk(loc); e = Yw * R.from_euler('xzy', [c['bend'][0] / 3, -c['bend'][1] / 3, c['bend'][2] / 3], degrees=True) * Yw.inv(); loc[s] = (BASE[s][0], Q[PAR[s]].inv() * e * Q[s])
        P, Q = fk(loc); want = (Y(yaw * .5) if yaw < 95 else Yw) * Q0['Head']             # his eyes stay on the man in front as long as a neck allows
        if 95 <= yaw < 360: want = Y(np.interp(yaw, [95, 200, 270, 360], [47, 215, 335, 360])) * Q0['Head']
        loc['Head'] = (BASE['Head'][0], Q['neck_01'].inv() * R.from_quat(R.concatenate([want]).as_quat()[0]))
        P, Q = fk(loc)
        for s, S in (('l', 'L'), ('r', 'R')):
            th, ca, fo = 'thigh_' + s, 'calf_' + s, 'foot_' + s; f = c[S + 'f'][0]; toe, heel = c[S + 't']
            hinge = Y(yaw * f + (yaw * .5 + toe * .5) * (1 - f)).apply(HINGE[th]); q1, q2, at = two_bone(P[th], c[S], .429, .459, hinge); top = max(top, np.linalg.norm(at - c[S]))
            q1 = q1 * OUT_ROT[th]; loc[th] = (BASE[th][0], Q['pelvis'].inv() * q1); loc[ca] = (BASE[ca][0], q1.inv() * q2)
            dirY = Q0[fo].apply([0, 1, 0]); side = unit(np.cross([0, 1, 0], [dirY[0], 0, dirY[2]])); flat = Y(toe) * R.from_rotvec(side * np.radians(heel)) * Q0[fo]
            shin = q2 * R.from_euler('x', -62, degrees=True); both = R.from_quat([flat.as_quat(), shin.as_quat() * (1 if flat.as_quat() @ shin.as_quat() >= 0 else -1)])
            q3 = R.from_quat(unit(both.as_quat()[0] * (1 - f) + both.as_quat()[1] * f)); loc[fo] = (BASE[fo][0], q2.inv() * q3)
            ua, la = 'upperarm_' + s, 'lowerarm_' + s; clav = 'clavicle_' + s; turn = R.identity() if fixed else Yw; tgt = P['pelvis'] + turn.apply(c[s + 'h']); hinge = Yw.apply(HINGE[ua])
            if s + 'e' in c: d = unit(tgt - P[ua]); e = c[s + 'e']; e = unit(e - d * (e @ d)); hinge = np.cross(e, d)     # (the elbow goes where it is pointed)
            q1, q2, at = two_bone(P[ua], tgt, .251, .244, hinge); q1 = q1 * OUT_ROT[ua]; loc[ua] = (BASE[ua][0], Q[clav].inv() * q1); loc[la] = (BASE[la][0], q1.inv() * q2)
            if s + 'f' in c:                                                                 # fingers along the hand's own y, palm along its x (the right hand's -x)
                ha = 'hand_' + s; loc[ha] = (BASE[ha][0], q2.inv() * (HAND[s][i] if s in HAND else basis(unit(c[s + 'f']), c[s + 'p'] * (1 if s == 'l' else -1))))
        F.append({k: (v[0], v[1].as_quat()) for k, v in loc.items()})
    print(f'    furthest an ankle is from where it was asked to be: {top * 100:.1f} cm'); return T, F

# ---- write: the same bones, only these clips
out = {k: J[k] for k in ('asset', 'nodes', 'scenes', 'scene')}; out.update(accessors=[], bufferViews=[], animations=[]); blob = bytearray()
def put(a, kind):
    a = np.asarray(a, '<f4'); out['bufferViews'].append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes)); blob.extend(a.tobytes())
    out['accessors'].append(dict(bufferView=len(out['bufferViews']) - 1, componentType=5126, count=len(a), type=kind, **(dict(min=[float(a.min())], max=[float(a.max())]) if kind == 'SCALAR' else {}))); return len(out['accessors']) - 1
BONES = [name[c['target']['node']] for c in jab['channels'] if c['target']['path'] == 'rotation']; info = {}
for clip, keys in CLIPS.items():
    print(clip); T, F = bake(keys); A = dict(name=clip, channels=[], samplers=[]); ti = put(T, 'SCALAR'); info[clip] = round(float(T[-1]), 3)
    for bone in BONES:
        q = np.array([f[bone][1] for f in F]); q[0] *= np.sign(q[0] @ REST[bone][1].as_quat()) or 1
        for i in range(1, len(q)):
            if q[i] @ q[i - 1] < 0: q[i] = -q[i]                                         # (one hemisphere, or two clips cancel when they blend)
        A['samplers'].append(dict(input=ti, output=put(q, 'VEC4'), interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=name.index(bone), path='rotation')))
    A['samplers'].append(dict(input=ti, output=put([f['pelvis'][0] for f in F], 'VEC3'), interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=name.index('pelvis'), path='translation'))); out['animations'].append(A)
out['buffers'] = [dict(byteLength=len(blob))]; js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('lengths', info, '->', os.path.getsize(OUT) // 1024, 'KB')
