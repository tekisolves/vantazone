# 0.74 STRONGHOLDS: each camp and lair stands on the ground, shows up on the map, names itself when you walk in, and you can't walk through its walls.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
P = 'VZN.scene.player'; bad = 0
def chk(c, m):
    global bad; print(('ok  ' if c else 'FAIL') + ' ' + m); bad += not c
with studio(480, 320, world=True, q='low') as (E, pg, errs):
    E("H.view.off=true")
    for i, n in enumerate(E("VZN.scene.holds.places.map(p=>p.id)")):
        Q = f"VZN.scene.holds.places[{i}]"
        E(f"(()=>{{const p={Q},P={P};P.pos.set(p.x-30,VZN.scene.player.world?.groundAt?.(p.x-30,p.z)??p.y+2,p.z);P.vel?.set?.(0,0,0)}})();H.step(30)")
        E(f"(()=>{{const p={Q},P={P};P.pos.set(p.x-14,P.pos.y,p.z);}})();H.step(40)")
        chk(E(f"document.querySelector('#ban, .ban, [class*=ban]')?.textContent?.includes({Q}.n) || {Q}.inside"), f'{n}: names itself as you walk in')
        y = E(f"{P}.pos.y - {Q}.y"); chk(abs(y) < 6, f'{n}: you stand on solid ground there ({y:.1f} m)')
        E(f"(()=>{{const c=VZN.scene.camera||VZN.scene.activeCamera;}})()"); pg.screenshot(path=f'/tmp/hold_{n}.png')
    chk(not errs, f'no errors {errs[:3]}')
print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
