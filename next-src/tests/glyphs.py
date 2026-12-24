# GLYPHS (0.65): the shared look of every power (game/glyphs.js). For judging it by eye: tests/_look.py coil ward push combo
#   WORDS   each power says its own word: the Lance writes its own wheel (world/lancefx.js), the Almighty 'en ota', the push 'en', and each seal goes when the power does
#   LETTERS the word texture really has the Vantic letters in it         IMPACT  a blow that lands draws one star, a miss draws none
#   CLEAR   nothing opaque ever stands between the camera and him: the old balls are gone, the burst is over in 0.4 s
#   IDLE    nothing drawn when nothing happens      PHONE  it all runs on the low setting too      ERRORS (a shader that fails shows here)
import sys
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t)
ON = "VZN.scene.meshes.filter(m=>/^sig(Seal|Star|Shell)/.test(m.name)&&m.isEnabled()).map(m=>m.name)"
for q in ('mid', 'low'):
    with studio(240, 240, q=q) as (E, pg, errs):
        E("window.G=VZN.scene.combat.glyphs;H.home();H.step(30)"); idle = E(ON)
        E("H.inp.melee=1;H.inp.meleeHeld=1;H.step(50)"); w1 = E("G.live.concat(VZN.scene.getMeshByName('fxLanceSeal0').isEnabled()?['vanta']:[])"); E("H.inp.meleeHeld=0;H.step(4)"); b = E(ON); E("H.step(40)"); g1 = E("G.live")
        E("H.inp.pulse=1;H.inp.pulseHeld=1;H.step(50)"); w2 = E("G.live"); E("H.inp.pulseHeld=0;H.step(60)"); g2 = E("G.live"); E("H.step(220);H.tap('pulse');H.step(6)"); w3 = E("G.live"); E("H.step(80)"); g3 = E("G.live")
        tag = q.upper()
        check('WORDS', w1 == ['vanta'] and w2 == ['en ota'] and w3 == ['en'] and not (g1 or g2 or g3), f'{tag}: {w1} {w2} {w3}, all gone after')
        px = E("(()=>{const t=VZN.scene.textures.find(t=>t.name==='word_rilu'),c=t.getContext(),d=c.getImageData(0,0,256,256).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>128)n++;return n})()"); check('LETTERS', px > 900 and pg.evaluate("document.fonts.check(\"36px 'VZ Vantic'\")"), f'{px} px of letters in the ring')
        E("H.home();H.place([[1.5,0]]);H.step(12);window.N=0;(()=>{const s=G.star;G.star=(...a)=>{N++;return s(...a)}})();H.tap('melee');H.step(40)"); n1 = E("N"); E("H.place([]);H.step(40);H.home();N=0;H.tap('melee');H.step(40)"); n0 = E("N"); check('IMPACT', n1 == 1 and n0 == 0, f'one blow that lands: {n1} star, a miss: {n0}')
        E("H.home();H.step(40);G.star(VZN.scene.player.pos,3,'signal',1);G.shell(VZN.scene.player.pos,3);H.step(26)"); left = E(ON); check('CLEAR', not left and not E("VZN.scene.meshes.some(m=>/^boom/.test(m.name))"), f'0.43 s after the biggest burst: {left or "nothing left"}')
        check('IDLE', not idle, idle or 'nothing drawn'); check('ERRORS', not errs, errs[:4])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
