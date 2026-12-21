# 0.71 THE GUNS: two guns, the right numbers, a reload that happens in the right order (and can be cut short), the cell empties and burns,
# changing guns puts one away and draws the other, parts change the numbers, the hands are where they should be in both views.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
P = 'VZN.scene.player'; bad = 0
def chk(c, m):
    global bad; print(('ok  ' if c else 'FAIL') + ' ' + m); bad += not c
with studio(300, 200, q='low', url=os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?explore&tod=day&gun=rifle') as (E, pg, errs):
    E("H.view.off=true;VZN.scene.player.photo=null;VZN.engine.setHardwareScalingLevel(6);(()=>{const I=VZN.scene.input,o=I.poll;I.poll=function(d){o.call(this,d);I.reload=!!H.inp.reload;H.inp.reload=0;I.gun=!!H.inp.gun;H.inp.gun=0}})();window.SND=[];VZN.scene.audio.log=(n)=>SND.push(n)")
    E(f"H.home();{P}.ch.holster.snap(false);localStorage.removeItem('vz_loadout');H.step(20)")
    g = lambda js: E(f"(()=>{{const P={P},g=P.ch.gear,C=VZN.scene.combat;return {js}}})()")
    chk(g("[P.arms.cur,g.name]") == ['rifle', 'rifle'], 'starts with the rifle in his hands')
    chk(g("g.guns.pistol.root.parent.name") == 'holsterSeat', 'the pistol waits in the thigh holster')
    a0 = E("document.querySelector('#ammo').textContent"); chk(a0.startswith('30'), f'30 in the cell ({a0})')
    E("H.inp.aim=true;H.inp.fire=true;H.step(60);H.inp.fire=false"); n = int(E("document.querySelector('#ammo').textContent").split('/')[0])
    chk(10 <= 30 - n <= 12, f'full auto: {30 - n} shots in one second (630 a minute = 10.6)')
    chk(g("g.cur.level") < .7 and g("g.cur.mat.energy.colour.r") > .55, f'the cell empties ({g("g.cur.level"):.2f}) and burns warmer (red {g("g.cur.mat.energy.colour.r"):.2f})')
    chk(g("g.cur.heat") > .2, 'the barrel is hot after a burst')
    E("H.inp.aim=false;H.step(10);window.SND=[];H.inp.reload=1;H.step(1)"); chk(g("!!g.reload"), 'R starts a reload')
    E("H.step(200)"); s = E("SND.filter(n=>/cell|bolt|ready/.test(n))"); chk(s[:2] == ['cellout', 'cellin'] and 'boltback' not in s, f'charge left: out, in, no bolt work {s}')
    chk(E("document.querySelector('#ammo').textContent").startswith('30'), 'full again')
    E("window.SND=[];H.inp.fire=true;H.step(220);H.inp.fire=false;H.step(200)"); s = E("SND.filter(n=>/cell|bolt|ready/.test(n))")
    chk(s == ['cellout', 'cellin', 'boltback', 'boltgo', 'ready'], f'empty: out, in, the bolt back, the bolt home {s}')
    chk(E("VZN.scene.combat.laser&&VZN.scene.getMeshByName('cellfx')?.isEnabled()"), 'the spent cell was thrown clear')
    E("H.inp.fire=true;H.step(8);H.inp.fire=false;H.inp.reload=1;H.step(1)"); t = 0
    while not g("g.reload&&g.reload.home") and t < 200: E("H.step(1)"); t += 1
    E("H.inp.fire=true;H.step(2);H.inp.fire=false"); st = [t, g("!g.reload"), E("document.querySelector('#ammo').textContent")]; chk(st[1] and st[2].startswith('29'), f'firing once the cell is home cuts the rest short {st}')
    E("H.inp.gun=1;H.step(60)"); chk(g("[P.arms.cur,g.name,P.ch.holster.state]") == ['pistol', 'pistol', 'hand'], 'G: the pistol in hand')
    chk(g("g.guns.rifle.root.parent.name") == 'backSeat', 'the rifle on his back')
    chk(E("document.querySelector('#ammo').textContent").startswith('15'), 'the pistol has its own cell')
    E("H.inp.gun=1;H.step(60)"); a1 = E("document.querySelector('#ammo').textContent"); chk(a1.startswith(st[2][:2]), f'back to the rifle: it kept its count ({a1})')
    # parts change the numbers
    k0 = g("P.gunStat.kick[0]"); E(f"{P}.arms.set('rifle','muzzle','brake');H.step(2)"); k1 = g("P.gunStat.kick[0]"); chk(k1 < k0 * .8 and g("g.cur.part.brake.isEnabled()"), f'the breaker holds the kick down ({k0:.4f} -> {k1:.4f}) and is on the gun')
    E(f"{P}.arms.set('rifle','cell','long');H.step(2)"); chk(g("P.gunStat.mag") == 45, 'deep cell: 45')
    E(f"{P}.arms.set('rifle','sight','scope');H.inp.aim=true;H.step(30)"); chk(g("P.cam.fov") < .55, f'far eye zooms in (fov {g("P.cam.fov"):.2f})')
    E(f"H.inp.aim=false;{P}.arms.set('rifle','sight','irons');{P}.arms.set('rifle','muzzle','claws');{P}.arms.set('rifle','cell','cell');H.step(30)")
    # both hands where they belong
    for v in ('false', 'true'):
        E(f"{P}.fps.toggle({v});H.inp.aim=true;H.step(50)"); e = g("P.ch.style.holdDbg.sightErr"); l = g("P.ch.style.leftErr ?? 9")
        chk(e < .006 and l < .02, f"{'first' if v == 'true' else 'third'} person: the sight within {e*1000:.1f} mm, the left hand within {l*1000:.0f} mm")
    # 0.72 the gunsmith: L opens it, the fight holds, a part chosen there is on the gun, it is remembered
    E("dispatchEvent(new KeyboardEvent('keydown',{code:'KeyL'}))"); chk(E("VZN.scene.gameHud.open"), 'L opens the gunsmith (the game holds)')
    E("document.querySelector('#smith [data-part=holo]').click()"); chk(g("g.cur.part.holo.isEnabled()&&!g.cur.part.irons.isEnabled()&&P.arms.partsOf('rifle').sight==='holo'"), 'a part chosen there is on the gun')
    chk('holo' in E("localStorage.vz_loadout"), 'and remembered on this device')
    E("document.querySelector('#smith [data-gun=pistol]').click()"); chk(E("!!document.querySelector('#smith [data-part=brake]')&&!document.querySelector('#smith [data-part=scope]')"), 'the pistol shows its own parts')
    E("document.querySelector('#smith .go').click()"); chk(not E("VZN.scene.gameHud.open"), 'DONE closes it')
    chk(not errs, f'no errors {errs[:3]}')
print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
