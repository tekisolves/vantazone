# FISTS (0.60): what a blow is thrown with, and the light on it.
#   CURL    at the frame every blow of the combo lands, the striking hand is a closed fist (finger curl > 1.2 rad; open is ~.1)
#   TROOP   a trooper's punch too      SPREAD  the Almighty is let go with open, spread hands
#   GLOW    the light at the fist is round and soft: its sprite has a mask (0.57-0.59 drew a hard square)
#   COIL    the power runs down the arm into the loaded fist (switched off by accident in 0.58)     ERRORS  none
# usage: (server on :8765 at the repo root) python3 next-src/tests/fists.py [film]
import sys
from _studio import studio, shot, strip
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t)
CURL = "(ch=>['l','r'].map(h=>{const c=ch.hands[h].cur;return (c.index[0]+c.middle[0]+c.ring[0]+c.pinky[0])/4}))"
with studio(300, 300) as (E, pg, errs):
    E("H.home();H.place([[1.8,0]]);H.view.a=-1.1;H.view.d=2.6;H.view.h=1.3;H.view.th=1.15;H.step(20)")
    E("window.LAND=[];(()=>{const P=VZN.scene.player,f=P.fighter,F=VZN.scene.combat;let n0=null;VZN.scene.onAfterRenderObservable.add(()=>{const m=f.move;if(!m||!m.hits.length)return;const left=m.hits.filter(h=>h>f.t).length,key=f.name+left;if(n0!==null&&n0.name===f.name&&left<n0.left)LAND.push([f.name,m.limb[m.hits.length-left-1],%s(P.ch)]);n0={name:f.name,left}})})()" % CURL)
    tiles = []; E("H.tap('melee')")
    for i in range(110):
        if i in (8, 26, 52): E("H.tap('melee')")
        if 'film' in sys.argv and i % 7 == 0: tiles.append(shot(E))
        else: E("H.step(1)")
    if tiles: strip(tiles, '/home/claude/work/shots/fists.jpg')
    L = E("LAND"); hands = [(n, l, c['lr'.index(l[-1])]) for n, l, c in L if l.startswith('hand')]
    check('CURL', len(hands) >= 4 and all(c > 1.2 for *_, c in hands), ', '.join(f'{n} {l} {c:.2f}' for n, l, c in hands))
    E("(()=>{const f=VZN.scene.combat.foes[0];H.home();H.place([[1.6,0]]);H.step(5);f.punchCd=0;})()"); best = 0
    for i in range(70): E("H.step(1)"); best = max(best, E("(f=>f.fighter?.busy?Math.max(...%s(f.ch)):0)(VZN.scene.combat.foes[0])" % CURL))
    check('TROOP', best > 1.2, f'a trooper closes his hand to {best:.2f}')
    E("H.place([]);H.home();H.step(40);H.inp.pulse=1;H.inp.pulseHeld=1;H.step(80);H.inp.pulseHeld=0;H.step(12)"); c = E(CURL + "(VZN.scene.player.ch)")
    check('SPREAD', max(c) < .25, f'letting the Almighty go: curl {c[0]:.2f} / {c[1]:.2f}')
    E("H.home();H.step(90);H.inp.melee=1;H.inp.meleeHeld=1;H.step(70)")
    n = E("VZN.scene.meshes.filter(m=>/^fm\\d|flowEnd/.test(m.name)&&m.isEnabled()).length"); mask = E("!!VZN.scene.getMeshByName('flowMote').material.opacityTexture")
    check('GLOW', mask, 'the glow has a round mask'); check('COIL', n >= 3, f'{n} lights running down the loaded arm'); E("H.inp.meleeHeld=0;H.step(30)")
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
