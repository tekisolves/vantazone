# TURNS (0.94): does he turn like a person? Measured on the drawn skeleton with the game's OWN camera (the studio's side camera must stay off here: the gun aims
# where the camera looks, so with it he aims at the camera and his arms fold up. That fooled one audit.)
#   ORDER   the head gets round first, then the chest, then the hips     CURVE  it starts gently, hurries, settles      SAME  a small turn takes about as long as a big one
#   AIM     changing direction while aiming never swings the chest       SPOT   the feet wait, then step round         SMOOTH no bone snaps        COPY  same facing in, same body out
import sys, numpy as np
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t, flush=True)
B = ['pelvis', 'spine_03', 'Head', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r']
step = lambda M: np.degrees(np.arccos(np.clip((np.einsum('tnij,tnij->tn', M[:-1], M[1:]) - 1) / 2, -1, 1)))
with studio(160, 160) as (E, pg, errs):
    E("H.view.off=true;window.PB=VZN.scene.player;(()=>{const P=PB,ch=P.ch,V=P.pos.constructor;window.SN=()=>%s.map(b=>{const m=ch.nodes[b+'_'+ch.tag].getWorldMatrix().m,o=[];for(let r=0;r<3;r++){const l=Math.hypot(m[r*4],m[r*4+1],m[r*4+2]);o.push(m[r*4]/l,m[r*4+1]/l,m[r*4+2]/l)}return o})})()" % B)
    def film(n, each=''):
        r = []; 
        for _ in range(n): E(f"{each or 0};H.step(1)"); r.append(E("[SN(),PB.bodyYaw,Math.hypot(PB.vx,PB.vz)]"))
        return np.array([x[0] for x in r]).reshape(n, len(B), 3, 3), np.degrees(np.unwrap([x[1] for x in r]))
    # which way each part faces, from its own turn since the first frame (about the world's up)
    def yaw(M, i): D = np.einsum('ij,tik->tjk', M[0, i], M[:, i]); return np.degrees(np.unwrap(np.arctan2(D[:, 2, 0] - D[:, 0, 2], D[:, 0, 0] + D[:, 2, 2])))
    done = lambda a, k=.5: int(np.argmax(np.abs(a - a[0]) >= k * abs(a[-1] - a[0]))); times = {}
    for name, x, y in (('45', .7, .7), ('90', 1, 0), ('180', 0, -1)):
        E("H.home();H.inp.y=1;H.step(90)"); E(f"H.inp.x={x};H.inp.y={y}"); M, hips = film(46); times[name] = done(hips, .9)
        if name == '90':
            E("H.inp.x=0;H.inp.y=0;H.home();H.inp.y=1;H.step(111);H.inp.x=1;H.inp.y=0"); M2, _ = film(46); two = lambda i: (yaw(M, i) + yaw(M2, i)) / 2   # (0.110 half a stride later as well: his chest swings with his arms, and one run alone measures that)
            h, c, p = done(two(2)), done(two(1)), done(hips); check('ORDER', h <= c <= p and h < p, f'half way round at frame: head {h}, chest {c}, hips {p}')
            v = np.abs(np.diff(hips)); k = int(v.argmax()); check('CURVE', k >= 2 and v[0] < v[k] * .6 and v[-1] < v[k] * .1, 'hips, deg a frame: ' + ' '.join(f'{a:.1f}' for a in v[:18]))
        s = step(M); check('SMOOTH', s.max() < 42, f'{name} deg turn on the run: most in a frame {s.max():.0f} deg ({B[int(s.max(0).argmax())]})')
    check('SAME', max(times.values()) - min(times.values()) <= 10 and max(times.values()) < 34, f'frames to get round: {times}')
    w = 0; who = ''
    for a, b in (('x=1', 'x=-1'), ('x=-1', 'x=1'), ('y=1', 'y=-1')):
        E(f"H.home();H.inp.aim=true;H.inp.{a};H.step(80);H.inp.{b}"); M, _ = film(26); s = step(M)[:, [1, 2, 3, 4, 5, 6]]; s[:, 1] *= .5; who = f'{B[1:7][int(s.max(0).argmax())]} going {b}' if s.max() > w else who; w = max(w, s.max())
    check('AIM', w < 8, f'changing direction while aiming: chest and arms (and half of the head) move at most {w:.1f} deg in a frame, {who} (0.93: 14)')
    E("H.home();H.step(60);window.K=0"); M, hips = film(95, "if(K++<30)PB.yaw+=.05"); v = np.abs(np.diff(hips)); a = int(np.argmax(v > .05)); check('SPOT', a > 8 and abs(hips[-1] - hips[0]) > 70 and v.max() < 8, f'looking 86 deg round: the feet wait {a} frames, then he comes round {abs(hips[-1] - hips[0]):.0f} deg, fastest {v.max():.1f} deg a frame'); s = step(M)[:, :7]; check('SMOOTH', s.max() < 12, f'on the spot: most in a frame {s.max():.0f} deg above the hips')
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
