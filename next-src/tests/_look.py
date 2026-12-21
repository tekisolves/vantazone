# pictures of the powers, for judging the look by eye: python3 next-src/tests/_look.py coil ward push combo [out.jpg]
import sys
from _studio import studio, shot, strip
CAST = lambda i, place, more='': f"VZN.scene.magic.clear();VZN.scene.player.rushE=1;H.home();H.place({place});H.step(20);VZN.scene.magic.pick({i});{more}H.tap('magic')"
JS = {'ember': (CAST(0, '[[7,0],[9.5,.35]]'), 1, {}, 5, None), 'thread': (CAST(1, '[[9,0]]'), 1, {}, 4, None), 'still': (CAST(2, '[[2.2,0],[4,.6]]'), 1, {4: "H.tap('melee')"}, 14, None),
  'coil': ("H.home();H.place([[2.4,0]]);H.step(20);H.inp.melee=1;H.inp.meleeHeld=1;H.step(40)", 2, {6: 'H.inp.meleeHeld=0'}, 6, 'H.step(9)'), 'ward': ("H.home();H.step(20);H.inp.pulse=1;H.inp.pulseHeld=1;H.step(30)", 1, {}, 14, None), 'push': ("H.home();H.step(20);H.tap('pulse')", 1, {}, 4, None), 'combo': ("H.home();H.place([[2,0]]);H.step(12);H.tap('melee')", 1, {4: "H.tap('melee')", 9: "H.tap('melee')"}, 3, None)}
with studio(480, 400, world=True) as (E, pg, errs):
    T = []
    for n in sys.argv[1:]:
        s, _, ev, every, _2 = JS[n]; E("H.view.a=%s;H.view.d=%s;H.view.h=1.35;H.view.th=1.1" % ((-2.7 if n in ('ward', 'push') else 2.55 if n == 'coil' else -2.2 if n in ('ember', 'thread', 'still') else -1.05), 5 if n in ('thread', 'still', 'ember') else 3.2)); E(s)
        for i in range(8):
            if i in ev: E(ev[i])
            T.append(shot(E)); E(f"H.step({every - 1 if not (n == 'coil' and i >= 6) else 3})")
        E("H.inp.meleeHeld=0;H.inp.pulseHeld=0;H.place([]);H.step(260)")
    strip(T, '/home/claude/work/shots/look.jpg', 4); print(errs[:4])
