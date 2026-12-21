# 0.78 THE BACK RACK: it is on his back from the start, its clamps open as the hand brings the rifle in, shut on it when the hand lets go,
# open again as the hand comes to draw it, and rest shut when the rack is empty. The rifle really sits in it.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
P = 'VZN.scene.player'; bad = 0
def chk(c, m):
    global bad; print(('ok  ' if c else 'FAIL') + ' ' + m); bad += not c
U = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?explore&gun=rifle&tod=day'
with studio(240, 160, q='low', url=U) as (E, pg, errs):
    E(f"H.home();{P}.ch.holster.snap(false);H.step(5)"); H = f"{P}.ch.holster"
    chk(E(f"!!{H}.rack"), 'the rack is on his back with the rifle in his hand')
    E(f"{H}.put()"); s = []
    for i in range(16): E("H.step(2)"); s.append(E(f"{H}.shut"))
    chk(min(s) < .3, f'stowing: the clamps open ({min(s):.2f})'); chk(s[-1] > .95, 'and shut on the rifle')
    chk(E(f"{P}.ch.gear.guns.rifle.root.parent==={H}.seats.rifle"), 'the rifle is held by the rack')
    E(f"{H}.draw()"); s = []
    for i in range(12): E("H.step(2)"); s.append(E(f"{H}.shut"))
    chk(min(s) < .3, 'drawing: they open'); chk(s[-1] > .95, 'empty: they rest shut'); chk(E(f"{H}.inHand"), 'the rifle is in his hand')
    chk(not errs, f'no errors {errs[:3]}')
print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
