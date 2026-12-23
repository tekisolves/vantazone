# 0.99 THE RUNNER'S NEW LOOK: is everything on him, does it stay on him, and can a phone afford it?
#   python3 next-src/tests/runner.py
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
P = 'VZN.scene.player'; bad = 0
def chk(c, m):
    global bad; print(('ok   ' if c else 'FAIL ') + m); bad += not c
# the cape measured against his body, in the frame that is on screen: how far its top edge is from his shoulders, how far any point comes in front of his chest,
# how far it reaches, how many of its points are inside a leg
CAPE = """(()=>{const S=VZN.scene,P=S.player,ch=P.ch,m=ch.capes[0],p=m.getVerticesData('position'),V=P.pos.constructor,W=m.getWorldMatrix(),n=k=>ch.nodes[k+'_'+ch.tag].getAbsolutePosition(),neck=n('neck_01'),F=ch.root.getDirection(new V(0,0,1)),C=11,R=13;
 const at=i=>V.TransformCoordinates(new V(p[i*3],p[i*3+1],p[i*3+2]),W);let top=0,front=-9,far=0,leg=0,fin=true;const L=[['thigh_l','calf_l'],['thigh_r','calf_r'],['calf_l','foot_l'],['calf_r','foot_r']].map(([a,b])=>[n(a),n(b)]);
 for(let i=0;i<C*R;i++){const q=at(i),d=V.Distance(q,neck);if(!Number.isFinite(d))fin=false;if(i<C)top=Math.max(top,d);far=Math.max(far,d);const f=q.subtract(neck);front=Math.max(front,f.x*F.x+f.z*F.z);
  for(const [a,b] of L){const ab=b.subtract(a),t=Math.max(0,Math.min(1,V.Dot(q.subtract(a),ab)/ab.lengthSquared()));if(V.Distance(q,a.add(ab.scale(t)))<.06)leg++}}return {top,front,far,leg,fin}})()"""
with studio(200, 150, q='low') as (E, pg, errs):
    t = E(f"(()=>{{const c={P}.ch;return [c.outfit.getTotalIndices()/3,c.meshes.reduce((a,m)=>a+m.getTotalIndices()/3,0),c.outfit.subMeshes.length,c.capes.length,Object.values(c.look.wears).map(w=>w.item).join(' ')]}})()")
    V2 = E(f"{P}.ch.look.body==='runner'")   # (which hero: VZ_HERO=v2 or coat, see world/heroes.js)
    chk(t[0] < (30000 if V2 else 24000), f"outfit {t[0]:.0f} triangles (0.97: 23245; limit 30000), all of him {t[1]:.0f}, one draw for the outfit, one for the cape")
    chk(all(k in t[4] for k in (['r2_' + k for k in ('dreads', 'tee', 'trousers', 'jacket', 'gear', 'holster', 'gloves', 'boots', 'mane', 'cowl', 'ring')] if V2 else ['r_' + k for k in ('locs', 'coat', 'cuffs', 'leather', 'slacks', 'boots', 'mane', 'cowl', 'ring')])), 'every piece of the approved sheet is on')
    E("H.step(60)"); seen = {}
    def run(name, js, n=60, every=4):
        E(js); w = {'top': 0, 'front': -9, 'far': 0, 'leg': 0, 'fin': True}
        for _ in range(0, n, every):
            E(f"H.step({every})"); c = E(CAPE); w = {k: (w[k] and c[k]) if k == 'fin' else max(w[k], c[k]) for k in w}
        seen[name] = w
    run('stand', ''); run('walk', 'H.inp.y=.4'); run('sprint', 'H.inp.y=1;H.inp.sprint=true', 90); run('turn back', 'H.inp.y=-1', 60)
    run('Rush', f"H.home();{P}.rushE=1;H.inp.y=1;H.inp.sprint=true;H.inp.roll=1;H.inp.rollHeld=1", 90); run('jump', "H.home();H.step(60);H.inp.jump=1", 60); run('fall 14 m', f"H.home();{P}.pos.y+=14;{P}.vy=0;{P}.ground=false", 90)
    E("""(()=>{const P=VZN.scene.player;H.home();P.prevJump=false;P.pos.y+=60;P.ground=false;P.air=.5;P.vy=0;H.step(12);H.inp.jump=1;H.step(1);H.inp.jump=0;H.step(20);H.inp.roll=1;H.step(50)})()"""); run('flight', "H.inp.y=1", 60); run('boost', "H.inp.roll=1;H.inp.rollHeld=1", 90)
    for n, w in seen.items(): print('     %-10s top edge %.2f m from the neck, reaches %.2f m, at most %+.2f m past the neck to the front, %d points in a leg' % (n, w['top'], w['far'], w['front'], w['leg']))
    chk(all(w['fin'] for w in seen.values()), 'no bad numbers in the cape'); chk(max(w['top'] for w in seen.values()) < .42, 'the cape never leaves his shoulders, whatever the speed'); chk(max(w['far'] for w in seen.values()) < 1.75, 'and never stretches like rubber')
    chk(max(w['front'] for n, w in seen.items() if n not in ('flight', 'boost', 'Rush')) < .30, 'it stays behind him'); chk(max(w['leg'] for w in seen.values()) <= 6, 'and out of his legs')
    E("H.home();for(const k in H.inp)H.inp[k]=0;H.step(200)")
    g = E(f"(()=>{{const h={P}.ch.holster,g={P}.ch.gear.guns;return [g.pistol.root.parent===h.seats.pistol,g.pistol.root.isEnabled(false)]}})()"); chk(g == [True, V2], 'holstered, the pistol ' + ('shows in his thigh holster (v2: the jacket is short)' if V2 else 'is out of sight under the coat'))
    E(f"{P}.ch.holster.draw();H.step(40)"); chk(E(f"{P}.ch.gear.guns.pistol.root.isEnabled()"), 'drawn, it is in his hand')
    E(f"{P}.fps.toggle(true);H.step(90)"); chk(not E(f"{P}.ch.capes[0].isVisible"), 'first person: the cape is not in the way'); E(f"{P}.fps.toggle(false);H.step(90)"); chk(E(f"{P}.ch.capes[0].isVisible"), 'and it is back in third person')
    chk(not errs, f'no errors {errs[:3]}')
print('RESULT', 'PASS' if not bad else 'FAIL'); sys.exit(bool(bad))
