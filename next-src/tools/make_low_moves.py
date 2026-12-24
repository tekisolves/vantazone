# LOW MOVES (0.103): the clips the free packs don't have, posed here by hand on the game's own skeleton: a low round kick, a spinning leg
# sweep, a low guard, and the leg buckling when one lands. They start and end in the captured fighting stance (M_Jab, first frame), so
# they flow into the captured blows.
#   python3 next-src/tools/make_low_moves.py        (writes next-src/public/anims_low.glb)
# HOW TO CHANGE A MOVE: each clip below is a list of KEY POSES. Metres and degrees, he faces +z, his left is +x:
#   t    seconds             hip   (left, up, forward) of his hips      yaw  hips turned to his left       pitch / roll  hips lean forward / to his left
#   bend (forward, left, turn) shared by the three spine bones          L, R  where each ankle is (left, up, forward)
#   Lt, Rt  (toes turned to his left, heel lifted)     Lf, Rf  0 = the shoe is set by Lt / Rt, 1 = it follows the shin (a kicking foot)
#   lh, rh  where each hand is, measured from the hips and turning with them (left, up, forward)
# Anything a key leaves out is filled in smoothly from the keys round it.
import json, struct, os
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation as R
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
# the held power strike, in the same stance: weight on the back leg, fist at the hip, the front hand measuring him. Half way in = loaded, the end = full
CLIPS['M_Load'] = [dict(t=0, **STANCE),
    dict(t=.5, hip=(-.01, .75, -.10), yaw=-14, pitch=4, bend=(6, 0, -14), R=(-.14, .12, -.42), Rt=(-6, 6), lh=(.02, .42, .50), rh=(-.30, .10, -.02)),
    dict(t=1.0, hip=(-.02, .70, -.13), yaw=-22, pitch=6, bend=(10, 0, -20), L=(.22, .12, .22), Lt=(0, 8), R=(-.15, .12, -.44), Rt=(-10, 4), lh=(-.02, .42, .50), rh=(-.31, .06, -.10))]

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
def bake(keys):
    end = keys[-1]['t']; T = np.linspace(0, end, int(round(end * FPS)) + 1); C = {}
    for k, v in STANCE.items():
        ks = [q for q in keys if k in q]; t = [q['t'] for q in ks]; V = np.array([np.atleast_1d(q[k]) for q in ks], float); C[k] = PchipInterpolator(t, V)(T) if len(t) > 1 else np.repeat(V, len(T), 0)
    F = []; top = 0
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
            ua, la = 'upperarm_' + s, 'lowerarm_' + s; clav = 'clavicle_' + s; tgt = P['pelvis'] + Yw.apply(c['lh' if s == 'l' else 'rh'])
            q1, q2, at = two_bone(P[ua], tgt, .251, .244, Yw.apply(HINGE[ua])); top = max(top, 0); q1 = q1 * OUT_ROT[ua]; loc[ua] = (BASE[ua][0], Q[clav].inv() * q1); loc[la] = (BASE[la][0], q1.inv() * q2)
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
