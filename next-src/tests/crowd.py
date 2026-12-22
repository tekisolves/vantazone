# 0.82 only the nearest few troopers wear the full outfit (3 on a phone): with five close by, the three nearest are full, the other two light.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
bad = 0
def chk(c, m):
    global bad; print(('ok  ' if c else 'FAIL') + ' ' + m); bad += not c
U = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?explore&gun=pistol&tod=day&q=low&phone'
with studio(240, 160, world=True, q='low', url=U) as (E, pg, errs):
    E("H.view.off=true;H.home();H.place([[4,0],[5,.6],[6,-.6],[8,1.2],[9,-1.2]]);H.step(30)")
    r = E("VZN.scene.combat.foes.filter(f=>!f.parked&&f.root.isEnabled()).map(f=>{const o=f.ch.outfit;return [+f.ch.root.position.subtract(VZN.scene.activeCamera.globalPosition).length().toFixed(1),o.isVisible,o.worn?.rank,f.role,!!o.extra?.[0]]}).sort((a,b)=>a[0]-b[0])")
    print(r); full = [x[1] for x in r]
    chk(len(r) >= 5 and sum(full) == 3 and all(x[1] == (x[2] < 3) for x in r), 'the three nearest in full, the others light')
    chk(not errs, f'no errors {errs[:3]}')
print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
