# OTHERS (0.98): will another player see the same body? No network yet, so this proves the part that must be true first. Flat ground, 60 FPS, same dice.
#   SAME     the same buttons through his eyes and over his shoulder (two very different cameras): hips, legs, chest and head do the same
#   WHOLE    first person seen from outside: nothing is hidden, both shoulders sit where they belong        EYES   back inside: the head is hidden again, the gun is held
import sys, numpy as np
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t, flush=True)
P = 'VZN.scene.player'
SET = """H.view.off=true;(()=>{const P=VZN.scene.player,ch=P.ch,N=['pelvis','spine_03','Head','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'].map(b=>ch.nodes[b+'_'+ch.tag]);
      window.SEED=()=>{let a=7;Math.random=()=>{a=(a*16807)%2147483647;return a/2147483647}};window.SN=()=>N.map(n=>{const v=n.getAbsolutePosition();return [v.x-P.pos.x,v.y-P.pos.y,v.z-P.pos.z]});
      window.SH=()=>['upperarm_l','upperarm_r'].map(b=>ch.nodes[b+'_'+ch.tag].position.asArray());window.IX=()=>ch.meshes.map(m=>m.subMeshes[0].indexCount)})()"""
# (first person faces where he looks, like aiming: in third person his gun is kept up so both stand the same way)
MV = (('run', 'H.inp.y=1', 60), ('strafe', 'H.inp.x=1', 60), ('jump', 'H.inp.y=1;H.inp.jump=1', 60), ('dash', 'H.inp.y=1;H.inp.roll=1', 40), ('power', 'H.inp.pulse=1;H.inp.pulseHeld=true', 50))
# (judged on the typical distance: at a run one foot landing a frame earlier puts the two feet far apart for a moment, even between two films of the same view)
# every film starts from a freshly loaded game, or he is in another part of his stride each time
def film(fp):
    out = {}
    with studio(120, 120) as (E, pg, errs):
        E(SET); E(f"SEED();{P}.fps.toggle({fp});H.home();{P}.ch.holster.snap(false)")
        for nm, js, n in MV:
            E(f"H.inp.x=0;H.inp.y=0;H.home();for(let i=0;i<90;i++){{{P}.shotT=0;H.step(1)}};{js}"); R = []
            for i in range(n): R.append(E(f"({P}.shotT=0,H.step(1),SN())")); (i == 0) and E("H.inp.jump=0;H.inp.roll=0;H.inp.pulse=0;H.inp.pulseHeld=false")
            out[nm] = np.array(R)
    return out
A, B, C = film('false'), film('false'), film('true')
for nm, _, _ in MV:
    d0, d = np.linalg.norm(A[nm] - B[nm], axis=2), np.linalg.norm(A[nm] - C[nm], axis=2)   # (d0: the same view filmed twice, what chance alone does)
    check('SAME', np.median(d) < .07, f'{nm}: first against third person at most {d.max() * 100:.1f} cm apart (typically {np.median(d) * 100:.1f}); third person filmed twice: {d0.max() * 100:.1f} ({np.median(d0) * 100:.1f})')
with studio(160, 160) as (E, pg, errs):
    E(SET); E(f"{P}.fps.toggle(false);H.home();H.step(60)"); sh0, ix0 = np.array(E("SH()")), E("IX()")
    E(f"{P}.fps.toggle(true);H.step(30)"); a, ia = np.array(E("SH()")), E("IX()"); E(f"{P}.fps.outside=true;H.step(2)"); b, ib = np.array(E("SH()")), E("IX()"); E(f"{P}.fps.outside=false;H.step(2)"); c, ic = np.array(E("SH()")), E("IX()")
    check('WHOLE', np.abs(b - sh0).max() < 1e-4 and ib == ix0, f'shoulders {np.abs(b - sh0).max() * 1000:.1f} mm from their place, every triangle drawn {ib == ix0}'); check('EYES', ic == ia and sum(ic) < sum(ix0), 'inside again: head hidden')
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
