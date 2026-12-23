# THE RUNNER ON THE MOVE (0.99): the clothes and the cape in every way he moves, two pictures each (behind and from his side).
#   python3 next-src/tests/_moves.py out.jpg
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio, shot, strip
P = 'VZN.scene.player'
MOVES = [('walk', "H.inp.y=.4;H.step(70)"), ('jog', "H.inp.y=1;H.step(70)"), ('sprint', "H.inp.y=1;H.inp.sprint=true;H.step(80)"), ('turn', "H.inp.y=-1;H.inp.sprint=true;H.step(14)"),
  ('slide', "H.inp.y=1;H.inp.sprint=true;H.step(50);H.inp.rollHeld=1;H.inp.roll=1;H.step(10);"), ('rush', f"H.inp.rollHeld=0;H.step(60);{P}.rushE=1;H.inp.y=1;H.inp.sprint=true;H.inp.roll=1;H.inp.rollHeld=1;H.step(55)"),
  ('jump', "H.inp.rollHeld=0;H.inp.y=0;H.inp.sprint=false;H.step(120);H.home();H.inp.jump=1;H.step(10)"), ('fall', "H.step(14)"), ('land', "H.step(14)"), ('crouch', "H.inp.jump=0;H.step(60);H.inp.crouchHeld=1;H.step(60)"),
  ('aim', "H.inp.crouchHeld=0;H.home();H.inp.aim=true;H.step(60)"), ('drop', f"H.inp.aim=false;H.home();{P}.pos.y+=14;{P}.vy=0;{P}.ground=false;H.step(50)"), ('glide', "H.inp.jump=1;H.step(80)"), ('fly', "H.inp.jump=0;H.inp.roll=1;H.step(4);H.inp.y=1;H.inp.sprint=true;H.step(80)"), ('hover', "H.inp.y=0;H.inp.sprint=false;H.step(120)"),
  ('punch', f"H.home();H.inp.roll=0;H.step(200);"+"H.step(60);H.tap('melee');H.step(10)"), ('kick', "H.tap('melee');H.step(14);H.tap('melee');H.step(16)")]
out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/shots/moves.jpg'
with studio(430, 430, q=os.environ.get('Q', 'mid')) as (E, pg, errs):
    E("VZN.scene.lights.forEach(l=>{if(l.getClassName()==='DirectionalLight')l.shadowEnabled=false});H.home(-1.2)")
    if 'rifle' in sys.argv: E(f"{P}.ch.holster.snap(true)")
    T, L = [], []
    for n, js in MOVES:
        E(js)
        for a in (2.75, -1.3): E(f"Object.assign(H.view,{{a:{a},d:3.3,h:1.35,th:.95}});VZN.scene.activeCamera.fov=.72"); T.append(shot(E)); L.append(n)
    strip(T, out, 6, L); print('errors', errs[:4])
