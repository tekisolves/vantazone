# HANDS IN MOTION (0.102): close-ups of both hands in the moves he spends his time in, to judge by eye. Not a pass/fail test.
#   VZ_HERO=start python3 next-src/tests/_hands_film.py out.jpg
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio, shot, strip
# where a hand is on the picture (0..1)
AT = """(side=>{const S=VZN.scene,ch=S.player.ch,V=S.player.pos.constructor,h=ch.nodes['hand_'+side+'_'+ch.tag],p=V.TransformCoordinates(new V(0,.07,0),h.getWorldMatrix()),q=V.TransformCoordinates(p,S.getTransformMatrix());return [q.x/2+.5,.5-q.y/2]})"""
out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/shots/hands_film.jpg'; T, L = [], []
with studio(1100, 1100, q='high') as (E, pg, errs):
    E("VZN.scene.player.ch.holster?.snap(true);VZN.scene.meshes.forEach(m=>{if(/^(gun_|rack)/.test(m.name))m.isVisible=false});VZN.scene.lights.forEach(l=>{if(l.getClassName()==='DirectionalLight')l.shadowEnabled=false})")
    def pics(name):
        E("H.step(1)")
        for side, a in (('r', 1.35), ('l', -1.35), ('r', 2.6), ('l', .45)):      # each hand from its own side, then from behind and in front
            E(f"Object.assign(H.view,{{a:{a},d:1.9,h:1.15,th:1.0}});VZN.scene.activeCamera.fov=.85"); im = shot(E); x, y = E(AT + f"('{side}')"); W = im.width; r = int(W * .085); cx, cy = int(x * W), int(y * W)
            T.append(im.crop((cx - r, cy - r, cx + r, cy + r)).resize((300, 300))); L.append(f'{name} {side}')
    E("H.home();H.step(150)"); pics('stand')
    E("H.inp.y=.35;H.step(60)"); pics('walk')
    E("H.home();H.inp.y=1;H.step(50)"); pics('run')
    E("H.inp.sprint=true;H.step(70)"); pics('sprint'); E("H.step(9)"); pics('sprint+9')
    E("H.inp.jump=1;H.step(16)"); pics('jump')
    E("(()=>{const P=VZN.scene.player;H.home();P.pos.y+=60;H.inp.y=1;H.step(12);H.inp.jump=1;H.step(70)})()"); print('air mode', E("VZN.scene.player.mode")); pics('glide')
    strip(T, out, 8, L); print('errors', errs[:3])
