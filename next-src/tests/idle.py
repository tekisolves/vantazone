# IDLE (0.107): is he smooth at EVERY stage of standing still? Stopping, settling, the hand going to his hip, glances, weight shifts, shoulder rolls, and leaving
# it again at any moment. Measured on the finished skeleton: how much each bone's turning speed changes from one frame to the next (deg per frame, per frame). A
# person's never jumps; a pop or a twitch does. Also: hips that hop, feet that slide or shuffle on the spot. usage: VZ_HERO=start python3 next-src/tests/idle.py [fps]
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
FPS = int(next((a for a in sys.argv[1:] if a.isdigit()), 60)); ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t)
N = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r', 'fh_index1_l', 'fh_middle2_l', 'fh_index1_r', 'fh_middle2_r']
def turns(Q):   # each frame's turn as a rotation vector (deg), per bone
    a, b = Q[:-1], Q[1:]; w = a[..., 3] * b[..., 3] + (a[..., :3] * b[..., :3]).sum(-1); v = a[..., 3:4] * b[..., :3] - b[..., 3:4] * a[..., :3] - np.cross(a[..., :3], b[..., :3]); s = np.sign(w); s[s == 0] = 1; w, v = w * s, v * s[..., None]
    n = np.linalg.norm(v, axis=-1); return v * (np.degrees(2 * np.arctan2(n, w)) / np.maximum(n, 1e-12))[..., None]
with studio(200, 200, q='low') as (E, pg, errs):
    if FPS != 60: E(f"VZN.engine.getDeltaTime=()=>1000/{FPS}")
    E("""(()=>{const ch=VZN.scene.player.ch,P=VZN.scene.player,N=%s.map(n=>ch.nodes[n+'_'+ch.tag]);window.REC=null;VZN.scene.onAfterRenderObservable.add(()=>{if(!REC)return;
      REC.push([N.map(n=>{const q=n.rotationQuaternion;return [q.x,q.y,q.z,q.w]}),N.map(n=>{const v=n.getAbsolutePosition();return [v.x,v.y,v.z]}),[P.stillT||0,ch.style.foldW||0,ch.style.look||0,ch.style.sideE||0,ch.limbs.alive.act.k||0,Math.hypot(P.vx,P.vz)]])})})()""" % N)
    n = lambda s: max(1, round(s * FPS)); GO = {'walk': 'H.inp.y=.35', 'jog': 'H.inp.y=1', 'sprint': 'H.inp.y=1;H.inp.sprint=true'}; worst = {}
    def rec(name, js, pre=None, secs=3.):
        if pre: E(pre)
        E(f"REC=[];{js}"); E(f"H.step({n(secs)})"); r = E("(()=>{const r=REC;REC=null;return r})()"); Q = np.array([x[0] for x in r]); X = np.array([x[1] for x in r]); S = np.array([x[2] for x in r]); W = turns(Q); D = np.linalg.norm(np.diff(W, axis=0), axis=-1)
        fing = [i for i, b in enumerate(N) if b.startswith('fh_')]; body = [i for i in range(len(N)) if i not in fing]; k = np.unravel_index(D[:, body].argmax(), D[:, body].shape); f = k[0]
        still = S[:, 0] > .5; slide = max((np.linalg.norm(np.diff(X[still][:, N.index(b)][:, [0, 2]], axis=0), axis=1).sum() for b in ('foot_l', 'foot_r')), default=0) if still.sum() > 2 else 0
        hip = np.abs(np.diff(X[:, 0, 1], n=2)).max() * 1000; top = sorted(((D[:, i].max(), N[i], int(D[:, i].argmax())) for i in body), reverse=True)[:3]
        worst[name] = (D[:, body].max(), hip, slide, D[:, fing].max()); print(f"  {name:26s} jump {D[:, body].max():5.2f} deg  " + ', '.join(f'{b} {v:.1f} @{t / FPS:.2f}s' for v, b, t in top) + f" | hips {hip:.1f} mm | feet moved {slide * 100:.1f} cm | fingers {D[:, fing].max():.1f} | stand {S[f + 1, 0]:.2f}s hip-hand {S[f + 1, 1]:.2f}"); return S
    H0 = f"H.home();for(const k in H.inp)H.inp[k]=0;H.step({n(1.5)})"
    for g, js in GO.items(): rec(f'(steady {g})', '', f"H.home();{js};H.step({n(.9)})", 1.0)
    for g, js in GO.items(): rec(f'stop from a {g}', 'H.inp.y=0;H.inp.sprint=false', f"H.home();{js};H.step({n(1.4)})", 3.)
    rec('stands 3 to 6 s (hand to hip)', '', H0 + f";H.step({n(1.2)})", 3.5)
    rec('stands for 40 s', '', None, 40.)
    E(H0); rec('weight shift', 'VZN.scene.player.shiftT=0', f"H.step({n(4)})", 2.5); rec('a glance', 'VZN.scene.player.glanceT=0', None, 4.)
    for k in (0, 1): rec(('shoulder roll', 'wrist turn')[k], f"Object.assign(VZN.scene.player.ch.limbs.alive.act,{{k:.001,kind:{k},s:'l',t:9}})", None, 2.)
    for g, js in GO.items(): rec(f'off again, {g}, hand on hip', js, H0 + f";H.step({n(5)})", 1.6)
    rec('off again as the hand moves', 'H.inp.y=1', H0 + f";H.step({n(1.75)})", 1.6); rec('jump from the hip pose', 'H.inp.jump=1', H0 + f";H.step({n(5)})", 1.8)
    rec('look round, on the spot', "window.TT=VZN.scene.onBeforeRenderObservable.add(()=>{VZN.scene.player.yaw+=1.6*VZN.engine.getDeltaTime()/1000},-1,true)", H0 + f";H.step({n(5)})", 2.); E("VZN.scene.onBeforeRenderObservable.remove(TT)")
    calm = [k for k in worst if k.startswith(('stands', 'weight', 'a glance', 'shoulder', 'wrist'))]; move = [k for k in worst if k not in calm and not k.startswith('(')]; F = 60 / FPS
    check('CALM', max(worst[k][0] for k in calm) < 1.0 * F ** 2, f"standing: the biggest jump of any bone {max(worst[k][0] for k in calm):.2f} deg ({max(calm, key=lambda k: worst[k][0])})")
    gait = max(worst[k][0] for k in worst if k.startswith('(')); move = [k for k in move if not k.startswith(('stop from', 'off again'))]; slow = [k for k in move if 'sprint' not in k]   # (stops and starts: tests/stops.py, 20 of each)
    check('CHANGE', max(worst[k][0] for k in slow) < 25 * F ** 2 and max(worst[k][0] for k in move) < gait * 1.3, f"stopping, setting off, turning, jumping: {max(worst[k][0] for k in slow):.1f} deg ({max(slow, key=lambda k: worst[k][0])}; 0.102: 115); out of and into a sprint {max(worst[k][0] for k in move):.1f}, no rougher than the sprint itself ({gait:.1f})")
    check('HIPS', max(worst[k][1] for k in calm) < 1.0 * F ** 2, f"the hips never hop: {max(worst[k][1] for k in calm):.2f} mm"); check('FEET', max(worst[k][2] for k in calm if '40' not in k) < .06, f"feet stay put: {max(worst[k][2] for k in calm if '40' not in k) * 100:.1f} cm at most")
    check('ERRORS', not errs, errs[:3])
print('RESULT', 'PASS' if ok else 'FAIL')
