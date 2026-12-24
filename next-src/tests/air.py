# AIR (0.97, world/air.js): jumps, landings and the flash step on the drawn skeleton. Flat ground, 60 FPS.
#   STRETCH  he leaves the ground long         CURL    the knees come up at the top (standing), a long stride (running)      REACH  legs long again for the ground
#   ALIVE    no leg stands still in the air    LUNGE   the dash is one driving step                                         CATCH  landing on the run his hips sink
#   SMOOTH   no leg bone turns more than 45 deg in a frame       SAME   how high and how long he jumps is untouched
import sys, numpy as np
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t, flush=True)
with studio(160, 160) as (E, pg, errs):
    E("""H.view.off=true;(()=>{const P=VZN.scene.player,ch=P.ch,n=b=>ch.nodes[b+'_'+ch.tag];window.SN=()=>{const f=[Math.sin(P.bodyYaw),Math.cos(P.bodyYaw)],p=b=>{const v=n(b).getAbsolutePosition();return [v.x*f[0]+v.z*f[1],v.y]};
      return [['pelvis','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'].map(p),P.pos.y-VZN.scene.worldGround(P.pos.x,P.pos.z),P.ground?1:0]}})()""")
    def run(su, act, n):
        E(f"H.home();H.inp.y=0;H.step(40);{su};{act};0"); return [E("(H.step(1),SN())") for _ in range(n)]
    ang = lambda a, b: np.degrees(np.arctan2(b[0] - a[0], a[1] - b[1]))
    def legs(R): return np.array([[ang(r[0][1], r[0][2]), ang(r[0][2], r[0][3]), ang(r[0][4], r[0][5]), ang(r[0][5], r[0][6])] for r in R])
    J = "H.inp.jump=1;H.step(1);H.inp.jump=0"
    wrap = lambda d: np.abs((d + 180) % 360 - 180)
    for nm, su in (('standing', 'H.step(20)'), ('running', 'H.inp.y=1;H.step(80)')):
        R = run(su, J, 95); air = [i for i, r in enumerate(R) if not r[2]]; a, z = air[0], air[-1]; L = legs(R); knee = np.stack([L[:, 0] - L[:, 1], L[:, 2] - L[:, 3]], 1); mid = (a + z) // 2; h = [r[1] for r in R]
        ext = [max(np.hypot(r[0][1][0] - r[0][3][0], r[0][1][1] - r[0][3][1]), np.hypot(r[0][4][0] - r[0][6][0], r[0][4][1] - r[0][6][1])) for r in R]
        check('STRETCH', max(ext[a:a + 9]) > .76, f'{nm}: longest leg {max(ext[a:a + 9]):.2f} m as he leaves')
        if nm == 'standing': check('CURL', min(knee[mid]) > 85, f'{nm}: knees bent {knee[mid][0]:.0f} and {knee[mid][1]:.0f} deg at the top')
        else: check('CURL', abs(L[mid, 0] - L[mid, 2]) > 75, f'{nm}: thighs {abs(L[mid, 0] - L[mid, 2]):.0f} deg apart at the top')
        check('REACH', max(ext[z - 2:z + 1]) > .74, f'{nm}: longest leg {max(ext[z - 2:z + 1]):.2f} m just before he lands')
        d = wrap(np.diff(L, axis=0)); check('ALIVE', d[a + 4:z].max(1).min() > .25, f'{nm}: the stillest frame still turns {d[a + 4:z].max(1).min():.2f} deg'); check('SMOOTH', d.max() < 45, f'{nm}: most in a frame {d.max():.0f} deg')
        check('SAME', (1.55 < max(h) < 1.75 if nm == 'standing' else 1.8 < max(h) < 2.0), f'{nm}: {max(h):.2f} m high, {z - a + 1} frames in the air')
        if nm == 'running':
            hp = [r[0][0][1] for r in R]; g = [r[0][0][1] - 0 for r in R]; lo = min(g[z + 1:z + 9]); st = np.mean(g[-24:]); check('CATCH', st - lo > .05, f'the hips sink {100 * (st - lo):.0f} cm below his run as he lands')
    R = run('H.inp.y=1;H.step(60)', 'H.inp.roll=1;H.step(1);H.inp.roll=0', 30); L = legs(R); sp = np.abs(L[:, 0] - L[:, 2]); check('LUNGE', 60 < sp[1:14].max() < 108, f'the dash is one hard driving step, not the splits it was (0.109: 137): thighs {sp[1:14].max():.0f} deg apart at most: {sp[:14].round()}'); d = wrap(np.diff(L, axis=0)); check('SMOOTH', d.max() < 60, f'flash step: most in a frame {d.max():.0f} deg')
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
