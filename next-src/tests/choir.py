# 0.73 THE HOLLOW CHOIR: a cantor sings (a tell first), his bolts find a man standing still but not one who dashes, the ring under your feet
# answers after its tell, he blinks away when you close in, and the hollow steps behind you after his fade.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
P = 'VZN.scene.player'; bad = 0
def chk(c, m):
    global bad; print(('ok  ' if c else 'FAIL') + ' ' + m); bad += not c
with studio(240, 160, world=True, q='low') as (E, pg, errs):
    E("H.view.off=true;VZN.engine.setHardwareScalingLevel(6);H.flat=[250,141.8];H.home();window.HURT=[];(()=>{const V=VZN.scene.player.vitals,h=V.hurt;V.hurt=(n,x)=>{HURT.push(n);return h(n,x)}})()")
    put = lambda role, d, a=0: E(f"(()=>{{const P={P},f=VZN.scene.combat.foes.find(f=>f.role==='{role}'&&f.parked);f.parked=false;f.root.setEnabled(true);f.sleep?.(false);const y=P.yaw+{a};f.spawn(f.world,{{x:P.pos.x+Math.sin(y)*{d},z:P.pos.z+Math.cos(y)*{d}}},0);f.noRespawn=true;f.mind='fight';f.cd=0;f.ringCd=99;f.blinkCd=0;return VZN.scene.combat.foes.indexOf(f)}})()")
    i = put('cantor', 13); F = f"VZN.scene.combat.foes[{i}]"
    E("H.step(4)"); chk(E(f"{F}.sing>0") and E("VZN.scene.combat.glyphs.live.includes('rilu deri')"), 'the cantor sings first (a violet word in his hand)')
    E("H.step(150)"); chk(len(E("HURT")) >= 2, f'his bolts find a man who stands still ({len(E("HURT"))} of 3)')
    E(f"window.HURT=[];{F}.cd=0;H.step(50)"); n = 0
    for k in range(60): E(f"if(VZN.scene.combat.choir.orbs.some(o=>o.life>0&&o.p.subtract({P}.pos).length()<4)){{H.inp.x=1;H.inp.roll=1}}H.step(1);H.inp.x=0"); 
    chk(len(E("HURT")) <= 1, f'a dash through them is safe ({len(E("HURT"))} hit)')
    E(f"window.HURT=[];{F}.ringCd=0;{F}.cd=99;H.step(20)"); chk(E("VZN.scene.combat.choir.rings.some(r=>r.t>=0)"), 'the ring forms under you'); E("H.step(70)"); chk(len(E("HURT")) == 1, 'and answers when you stay in it')
    p0 = E(f"{F}.root.position.asArray()"); E(f"(()=>{{const P={P},q={F}.root.position;P.pos.set(q.x+2,P.pos.y,q.z+2)}})();H.step(20)"); p1 = E(f"{F}.root.position.asArray()")
    chk(((p0[0]-p1[0])**2 + (p0[2]-p1[2])**2) ** .5 > 6, 'close in and he blinks away')
    E(f"{F}.hurt(999,'chest');H.step(5)"); j = put('hollow', 7); G = f"VZN.scene.combat.foes[{j}]"
    E("window.HURT=[];H.step(4)"); chk(E(f"{G}.fade>0"), 'the hollow fades (his tell)'); E("H.step(32)")
    q = E(f"(()=>{{const P={P},f={G}.root.position,a=P.bodyYaw??P.yaw;return Math.cos(Math.atan2(f.x-P.pos.x,f.z-P.pos.z)-a)}})()"); chk(q < -.5, f'and is at your back ({q:.2f})')
    E("H.step(30)"); chk(len(E("HURT")) >= 1, 'cutting')
    chk(not errs, f'no errors {errs[:3]}')
print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
