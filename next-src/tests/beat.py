# BEAT (0.96): blows and powers with the timing of a hand-drawn fight. Flat ground, 60 FPS, measured on the drawn skeleton.
#   TIME    every blow still lands on the same frame as at one even speed        SNAP   the striking limb is fastest just before it lands, slow when it loads (moves over 9 frames)
#   SYNC    the picture is where the game thinks the move is                     DRIVE  gathering a power his hips draw back, letting go they drive through
import sys, numpy as np
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t, flush=True)
with studio(160, 160) as (E, pg, errs):
    E("""H.view.off=true;(()=>{const P=VZN.scene.player,ch=P.ch,n=b=>ch.nodes[b+'_'+ch.tag];window.SN=b=>{const f=[Math.sin(P.bodyYaw),Math.cos(P.bodyYaw)],h=n('pelvis').getAbsolutePosition(),v=n(b).getAbsolutePosition();
      const F=P.fighter;return [v.x-h.x,v.y-h.y,v.z-h.z,F.name||'',F.t,F.move?F.move.hits[0]:-1,(h.x-P.pos.x)*f[0]+(h.z-P.pos.z)*f[1],P.weight.fwd]}})()""")
    for mv, limb in (('jab', 'hand_l'), ('cross', 'hand_r'), ('sweep', 'foot_l'), ('heavy', 'hand_r')):
        E("H.home();H.step(40);VZN.scene.player.ch.holster?.snap(true);H.step(20)")
        r = E(f"(()=>{{const F=VZN.scene.player.fighter;F.start('{mv}');const m=F.move;return [(m.hits[0]-m.from)/m.speed,F.toHit]}})()")
        R = [E(f"(H.step(1),SN('{limb}'))") for _ in range(int(r[0] * 60) + 8)]
        land = next(i for i, x in enumerate(R) if x[4] >= x[5]) + 1; v = [0] + [float(np.linalg.norm(np.subtract(b[:3], a[:3]))) * 60 for a, b in zip(R[:-1], R[1:])]
        q = max(2, land // 3); early, top = np.mean(v[1:q + 1]), max(v[max(0, land - 4):land + 2])
        check('TIME', abs(land - r[0] * 60) <= 1.6 and abs(r[1] - r[0]) < .002, f'{mv}: lands on frame {land}, an even speed would be {r[0] * 60:.1f}')
        if land > 9: check('SNAP', top > 1.6 * early, f'{mv}: {limb} {early:.1f} m/s loading, {top:.1f} m/s as it lands')
    for nm, key, n in (('push', 'pulse', 60), ('bolt', None, 90)):
        E("H.home();H.step(90)"); z = E("SN('hand_l')")[6]
        if key: E(f"H.inp.{key}=1;H.inp.{key}Held=true;H.step(1);H.inp.{key}=0;H.inp.{key}Held=false")
        else: E("VZN.scene.player.boltK=0")
        w = []
        for i in range(n):
            if not key: E(f"VZN.scene.player.boltK={min(1, i / 40)}" if i < 50 else "(()=>{const P=VZN.scene.player;P.boltK=-1;if(!(P.boltThrowT>0)&&!window.TH){window.TH=1;P.boltThrowT=.3}})()")
            w.append(E("(H.step(1),SN('hand_l'))")[6] - z)
        a, b = min(w), max(w); check('DRIVE', a < -.06 and b > .05 and np.argmin(w) < np.argmax(w), f'{nm}: hips {-a * 100:.0f} cm back as he gathers, {b * 100:.0f} cm through as he lets go; biggest step in a frame {np.abs(np.diff(w)).max() * 100:.1f} cm')
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
