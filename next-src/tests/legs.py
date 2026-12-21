# LEGS (0.62): does he stand on his legs? Drawn skeleton, flat ground, 60 FPS.
#   KNEE   the leg that carries him is nearly straight: a real walker's is ~0-15 deg at mid-stance (0.59: standing 31, walk 16, jog 39)
#   HIPS   they rise and fall over each step like a walker's (2-8 cm)          GROUND  the shoes stay on the ground: never sunk, never floating
#   DIP    a landing still folds the knees      CROUCH  so does a crouch, and the coil   SLOPE  on a hillside too
#   STEADY standing, the hips hold still        SMOOTH  no leg bone snaps                 ERRORS none
# usage: python3 next-src/tests/legs.py [film]
import sys, numpy as np
from _studio import studio, shot, strip
ok = True; FILM = 'film' in sys.argv
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t)
B = ['pelvis', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']; ix = {n: i for i, n in enumerate(B)}
u = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
def knees(P): return [180 - np.degrees(np.arccos(np.clip((u(P[:, ix['thigh_' + s]] - P[:, ix['calf_' + s]]) * u(P[:, ix['foot_' + s]] - P[:, ix['calf_' + s]])).sum(-1), -1, 1))) for s in 'lr']
with studio(300, 330) as (E, pg, errs):
    E("H.view.a=-1.3;H.view.d=2.9;H.view.h=1.1;H.view.th=.95")
    E("""(()=>{const P=VZN.scene.player,ch=P.ch,N=%s.map(n=>ch.nodes[n+'_'+ch.tag]),g=VZN.scene.worldGround;window.REC=null;VZN.scene.onAfterRenderObservable.add(()=>{if(!REC)return;
      REC.push([N.map(n=>{const v=n.getAbsolutePosition();return [v.x-P.pos.x,v.y-P.pos.y,v.z-P.pos.z]}),N.map(n=>{const q=n.rotationQuaternion;return [q.x,q.y,q.z,q.w]}),['l','r'].map(b=>{const v=ch.nodes['ball_'+b+'_'+ch.tag].getAbsolutePosition(),a=ch.nodes['foot_'+b+'_'+ch.tag].getAbsolutePosition();return Math.min(v.y-g(v.x,v.z),a.y-g(a.x,a.z)-.08)})])})})()""" % B)
    def rec(n): E(f"REC=[];H.step({n})"); r = E("(()=>{const r=REC;REC=null;return r})()"); return np.array([x[0] for x in r]), np.array([x[1] for x in r]), np.array([x[2] for x in r])
    R = {}
    for name, js, warm, n, every in (('stand', '', 110, 90, 8), ('walk', 'H.inp.y=.35', 80, 130, 5), ('jog', 'H.inp.y=1', 80, 50, 3)):
        E(f"H.home();{js};H.step({warm})")
        R[name] = rec(n)
        if FILM:
            T = []
            for _ in range(16): T.append(shot(E)); E(f"H.step({every - 1})")
            strip(T, f'/home/claude/work/shots/legs_{name}.jpg')
    K = {k: max(a.min() for a in knees(P)) for k, (P, *_) in R.items()}; M = {k: np.mean([a.mean() for a in knees(P)]) for k, (P, *_) in R.items()}
    check('KNEE', K['stand'] < 21 and K['walk'] < 14 and K['jog'] < 35, 'straightest: stand %.0f, walk %.0f, jog %.0f; average %.0f, %.0f, %.0f deg (0.59: 31, 16, 39; 30, 46, 74)' % (*K.values(), *M.values()))
    H = {k: np.ptp(P[:, 0, 1]) * 100 for k, (P, *_) in R.items()}; check('HIPS', 2 < H['walk'] < 8 and H['jog'] < 12, 'rise and fall: walk %.1f cm, jog %.1f cm' % (H['walk'], H['jog']))
    G = {k: g.min(1) * 100 for k, (*_, g) in R.items()}; check('GROUND', all(v.min() > -1 for v in G.values()) and G['walk'].max() < 7 and G['stand'].max() < 6 and G['jog'].max() < 18, 'lower foot over the ground (4-5 = standing on it): ' + ', '.join(f'{k} {v.min():.1f}..{v.max():.1f} cm' for k, v in G.items()))
    check('STEADY', H['stand'] < 1.5, f"standing, hips move {H['stand']:.2f} cm")
    E("H.home();H.step(60);H.inp.jump=1;H.step(1)"); P, *_ = rec(140); k = np.minimum(*knees(P)); check('DIP', k[45:].max() > 38, f'landing folds both knees to {k[45:].max():.0f} deg'); check('AFTER', k[-1] < 24, f'and he stands up again ({k[-1]:.0f} deg)')
    E("H.home();VZN.scene.input.crouch=true;H.step(60)"); P, *_ = rec(3); c = min(a.mean() for a in knees(P)); E("VZN.scene.input.crouch=false;H.home();H.step(60);H.inp.melee=1;H.inp.meleeHeld=1;H.step(100)"); P, *_ = rec(3); co = min(a.mean() for a in knees(P)); E("H.inp.meleeHeld=0;H.step(60)")
    check('CROUCH', c > 45 and co > 40, f'crouch {c:.0f} deg, coil {co:.0f} deg')
    # a hillside: the steepest walkable spot near by
    E("(()=>{const g=VZN.scene.worldGround;let b=[0];for(let x=100;x<1300;x+=12)for(let z=100;z<1300;z+=12){const s=Math.hypot(g(x+1,z)-g(x-1,z),g(x,z+1)-g(x,z-1))/2;if(g(x,z)>2&&s>b[0]&&s<.45&&Math.abs(g(x+6,z)-g(x,z))<4)b=[s,x,z]}H.old=H.flat;H.flat=[b[1],b[2]];H.home();H.inp.y=.5;H.step(60)})()"); P, Q, g = rec(80); s = max(a.min() for a in knees(P))
    check('SLOPE', s < 26 and np.percentile(g.min(1), 10) > -.03, f'walking a hillside: straightest {s:.0f} deg, lower toe joint {np.percentile(g.min(1), 10) * 100:.1f} cm (worst {g.min() * 100:.1f})'); E("H.flat=H.old;H.home()")
    sm = max((np.degrees(2 * np.arccos(np.abs((Q[1:, i] * Q[:-1, i]).sum(-1)).clip(0, 1))).max(), n, k) for k, (_, Q, _) in R.items() for n, i in ix.items()); check('SMOOTH', sm[0] < 42, 'biggest turn in one frame %.0f deg (%s, %s)' % sm)
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
