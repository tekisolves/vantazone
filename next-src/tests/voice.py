# 0.75 THE FIRST VOICE: she waits at the Undersong once the Warden is down, sings (bolts + ring), calls her Choir at two thirds,
# and her VERSE sends waves of song a beat apart: stand still and they hit, jump each one and they don't.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
P = 'VZN.scene.player'; M = 'VZN.scene.mission'; bad = 0
def chk(c, m):
    global bad; print(('ok  ' if c else 'FAIL') + ' ' + m); bad += not c
with studio(240, 160, world=True, q='low') as (E, pg, errs):
    E("H.view.off=true;VZN.engine.setHardwareScalingLevel(6);window.HURT=[];(()=>{const V=VZN.scene.player.vitals,h=V.hurt;V.hurt=(n,x)=>{HURT.push(n);return h(n,x)}})()")
    chk(not E(f"{M}.voiceOn"), 'she is not there before the Warden falls')
    E(f"{M}.won=true;{M}.update={M}.tick")
    L = "VZN.scene.holds.places.find(p=>p.id==='voiceLair')"
    E(f"(()=>{{const L={L},P={P};P.pos.set(L.x-11,L.y+4,L.z-19);P.yaw=.52}})();H.step(30)")
    chk(E(f"{M}.voiceOn"), 'walk up to the Undersong and the First Voice is there')
    chk(E("document.getElementById('vzgoal').textContent").startswith('SILENCE'), 'the goal says so')
    E("H.step(360)"); n = len(E("HURT")); chk(n >= 2, f'she sings and it hurts ({n} hits)')
    E(f"{M}.voice.hp={M}.voice.maxHp*.6;H.step(5)"); chk(E("VZN.scene.combat.foes.filter(f=>f.clan==='choir'&&f.role!=='voice'&&!f.parked).length") >= 2, 'at two thirds she calls her Choir')
    E(f"VZN.scene.combat.foes.filter(f=>f.clan==='choir'&&f.role!=='voice').forEach(f=>f.hurt(999,'chest'))")
    chk(not errs, f'no errors {errs[:3]}')
    E(f"{M}.voice.hp=0;H.step(300)"); chk(E("getComputedStyle(document.getElementById('vzend')).display") == 'flex' and 'SONG' in E("document.querySelector('#vzend h1').textContent"), 'silence her and the song is ended')
print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
