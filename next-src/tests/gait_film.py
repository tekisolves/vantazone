# HOW HE RUNS, ON FILM: a side view of walk, jog, sprint, the quick dash and the held dash, one picture every few frames.
# usage: python3 next-src/tests/gait_film.py [name ...]     -> $VZ_SHOTS/gait_<name>.jpg   (server on :8765 at the repo root)
import os, sys
from _studio import studio, shot, strip
OUT = os.environ.get('VZ_SHOTS', '/tmp') + '/gait_'; want = [a for a in sys.argv[1:] if a[0] != '-']; ANG = os.environ.get('ANG', '1.57')
RUNS = { 'walk': ('H.inp.y=.35', 70, 5), 'jog': ('H.inp.y=1;H.inp.sprint=false', 80, 3), 'sprint': ('H.inp.y=1;H.inp.sprint=true', 110, 2), 'start': ('H.inp.y=1;H.inp.sprint=true', 1, 4),
         'dash': ("H.inp.y=1;H.inp.roll=1", 0, 2), 'dash2': ("H.inp.y=1;H.step(60);H.inp.roll=1", 0, 2), 'rush': ("H.inp.y=1;H.inp.roll=1;H.inp.rollHeld=1", 150, 2), 'cruise': ("H.inp.y=1;H.inp.roll=1;H.inp.rollHeld=1;H.step(70);H.inp.rollHeld=0", 40, 2) }
with studio(260, 260, url=os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?ring=duel&tod=day&gun=pistol') as (E, pg, errs):
    E("(()=>{const S=VZN.scene;S.combat.foes[0].passive='still';window.P=S.player;H.flat=[0,0];H.home(0);H.place([]);S.combat.duel.lock.drop();S.combat.foes[0].dead=99;S.combat.foes[0].root.setEnabled(false)})()")   # (nobody to run into: the flying knee ends a held dash)
    E(f"Object.assign(H.view,{{a:{ANG},d:3.0,h:.95,th:.95}})")
    for n, (go, warm, every) in RUNS.items():
        if want and n not in want: continue
        E("H.home(0);P.rushE=1;H.place([]);H.step(40)"); E(go); log = []; tiles = []
        def keep(): E("(()=>{const l=Math.hypot(P.pos.x,P.pos.z);if(l>9){P.pos.x=0;P.pos.z=-6}})()")   # (never out of the ring)
        for i in range(warm): E("H.step(1)"); keep()
        for i in range(16):
            tiles.append(shot(E)); log.append(E("+Math.hypot(P.vx,P.vz).toFixed(1)"));
            for _ in range(every - 1): E("H.step(1)")
            keep()
        strip(tiles, OUT + n + os.environ.get('TAG', '') + '.jpg', 8, [str(v) for v in log]); print(n, log, flush=True)
    print(errs[:3])
