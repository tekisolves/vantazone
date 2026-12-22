# WEIGHT (0.95): does he push off, brake and plant like something that weighs 80 kg? Measured on the drawn skeleton, flat ground, 60 FPS.
#   PUSH    starting, the hips go ahead of the feet and the back leg stretches out      BRAKE   stopping, a foot lands well in front of the hips (athletes: ~40 cm)
#   DROP    he gets lower doing it          SETTLE  and then he is still and upright    GRIP    a foot that is down stays down          SAME  gameplay speed is untouched
import sys, numpy as np
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t, flush=True)
with studio(160, 160) as (E, pg, errs):
    E("""H.view.off=true;(()=>{const P=VZN.scene.player,ch=P.ch,n=b=>ch.nodes[b+'_'+ch.tag];window.SN=()=>{const f=[Math.sin(P.bodyYaw),Math.cos(P.bodyYaw)],o=b=>{const v=n(b).getAbsolutePosition();return [(v.x-P.pos.x)*f[0]+(v.z-P.pos.z)*f[1],v.y-P.pos.y,v.x,v.z]};
      return [o('pelvis'),o('ball_l'),o('ball_r'),o('neck_01'),Math.hypot(P.vx,P.vz),ch.feet.modes[0]==='lock'?1:0,ch.feet.modes[1]==='lock'?1:0,P.pos.x,P.pos.z]}})()""")
    def film(js, n): E(js); return [E("(H.step(1),SN())") for _ in range(n)]
    col = lambda R, i, j: np.array([r[i][j] for r in R])
    E("H.home();H.step(120)"); y0 = col([E("SN()")], 0, 1)[0]
    R = film("H.inp.y=1", 40); hip = col(R, 0, 0); back = hip - np.minimum(col(R, 1, 0), col(R, 2, 0)); lean = np.degrees(np.arctan2(col(R, 3, 0) - hip, col(R, 3, 1) - col(R, 0, 1)))
    check('PUSH', hip.max() > .09 and back[:26].max() > .45, f'hips {hip.max() * 100:.0f} cm ahead of where he stands, back foot {back[:26].max() * 100:.0f} cm behind them, chest forward {lean[:26].max():.0f} deg'); v = [r[4] for r in R]; t5 = next(i for i, x in enumerate(v) if x > 4.9); check('SAME', t5 <= 19, f'full running speed after {t5} frames (0.93: 19)')
    E("H.home();H.inp.y=1;H.step(100)"); yr = np.mean([E("(H.step(1),SN())")[0][1] for _ in range(24)]); R = film("H.inp.y=0", 90); hip = col(R, 0, 0); front = np.maximum(col(R, 1, 0), col(R, 2, 0)) - hip
    check('BRAKE', front[:24].max() > .33, f'front foot {front[:24].max() * 100:.0f} cm ahead of the hips'); check('DROP', yr - col(R, 0, 1)[:26].min() > .03, f'hips {100 * (yr - col(R, 0, 1)[:26].min()):.0f} cm lower than running')
    last = R[-20:]; w = max(np.ptp(col(last, 0, k)) for k in (1, 2, 3)); check('SETTLE', w < .02 and abs(col(last, 0, 1).mean() - y0) < .03, f'after 1.5 s he drifts {w * 100:.1f} cm, standing height within {abs(col(last, 0, 1).mean() - y0) * 100:.1f} cm of before')
    # a planted foot's slide: how fast the toe goes over the ground while it is pinned, start, stop and right about turn
    worst = 0
    for su, act in (("H.home();H.step(60)", "H.inp.y=1"), ("H.home();H.inp.y=1;H.step(90)", "H.inp.y=0"), ("H.home();H.inp.y=1;H.step(90)", "H.inp.y=-1")):
        E(su); R = film(act, 45)
        for s, m in ((1, 5), (2, 6)):
            d = [np.hypot(b[s][2] - a[s][2], b[s][3] - a[s][3]) for a, b in zip(R[:-1], R[1:]) if a[m] and b[m]]; worst = max(worst, float(np.percentile(d, 90)) if d else 0)
    check('GRIP', worst < .022, f'a pinned foot slides at most {worst * 100:.1f} cm a frame (9 frames in 10; 0.93: 1.3)')
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
