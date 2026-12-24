# CONTACT (0.64): does a blow land ON somebody? Fixed 60 FPS, one trooper, the whole combo.
#   REACH   from 1.2, 2.0 and 2.6 m away the jab arrives with the fist at his chest (it used to be one fixed hop)
#   SQUARE  a trooper 45 deg off to the side: he turns to him and hits him           CHAIN  every blow of the combo lands on the same man
#   HEAVY   the Lance reaches 4.4 m (0.108)      ALONE  nobody there: a short lunge, no flight      PICK  the stick chooses who gets it
#   FEET    a planted shoe holds the ground (slides < 5 cm)      JOLT  the hit comes back up his arm      SMOOTH / ERRORS
# usage: python3 next-src/tests/contact.py [film]
import sys, math
from _studio import studio, shot, strip
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t)
with studio(320, 300) as (E, pg, errs):
    E("H.view.a=-1.2;H.view.d=3.1;H.view.h=1.25;H.view.th=1.05")
    E("""(()=>{const S=VZN.scene,P=S.player,ch=P.ch,f=P.fighter,b=(c,n)=>c.nodes[n+'_'+c.tag].getAbsolutePosition();window.L=[];let n0=null;window.SL=[];let feet={};
      S.onAfterRenderObservable.add(()=>{const m=f.move,fo=S.combat.foes;if(m&&m.hits.length){const left=m.hits.filter(h=>h>f.t).length;if(n0&&n0.name===f.name&&left<n0.left){const limb=m.limb[m.hits.length-left-1],h=b(ch,limb);
          let best=9,who=-1;fo.forEach((o,i)=>{if(o.parked)return;for(const n of ['spine_03','spine_02','Head','neck_01','pelvis']){const c=b(o.ch,n),d=Math.hypot(c.x-h.x,c.y-h.y,c.z-h.z);if(d<best){best=d;who=i}}});L.push([f.name,+best.toFixed(2),who,+Math.hypot(P.vx,P.vz).toFixed(1),+Math.hypot(fo[0].ch.root.position.x-P.pos.x,fo[0].ch.root.position.z-P.pos.z).toFixed(2),!!P.warp,fo[0].air?1:0])}n0={name:f.name,left}}
        for(const s of ['l','r']){const v=b(ch,'ball_'+s),c=ch.feet.legs?.[s];const y=v.y-S.worldGround(v.x,v.z);const k=feet[s];if(m&&y<.052&&k&&k[2]<.052&&Math.hypot(P.vx,P.vz)<5)SL.push([f.name,s,Math.hypot(v.x-k[0],v.z-k[1])*100]);feet[s]=[v.x,v.z,y]}})})()""")
    GAP = "(()=>{const q=VZN.scene.combat.foes[0].ch.root.position,p=VZN.scene.player.pos;return Math.hypot(q.x-p.x,q.z-p.z)})()"
    r = []
    for d in (1.2, 2.0, 2.6):
        E(f"H.place([]);H.step(40);H.home();H.place([[{d},0]]);H.step(12);L=[];H.tap('melee')"); E("H.step(12)"); l = E("L"); r.append((d, l[0][1] if l else 9)); E("H.step(40)")
    check('REACH', all(x < .42 for _, x in r), ', '.join(f'from {d} m: fist {x} m from his body' for d, x in r))
    E("H.place([]);H.step(40);H.home();H.place([[1.9,.8]]);H.step(12);L=[];H.tap('melee');H.step(12)"); l = E("L"); a = E("(()=>{const q=VZN.scene.combat.foes[0].ch.root.position,P=VZN.scene.player,a=Math.atan2(q.x-P.pos.x,q.z-P.pos.z)-P.bodyYaw;return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))*57.3})()"); check('SQUARE', l and l[0][1] < .5 and a < 14, f'he was 46 deg off: now {a:.0f}, fist {l[0][1] if l else None} m from him'); E("H.step(40)")
    E("H.place([]);H.step(40);H.home();H.place([[2.1,.1]]);H.step(12);L=[];SL=[];H.tap('melee')"); T = []
    for i in range(112):
        if i in (8, 26, 52): E("H.tap('melee')")
        if 'film' in sys.argv and i % 7 == 0: T.append(shot(E))
        else: E("H.step(1)")
    if T: strip(T, '/home/claude/work/shots/contact.jpg')
    l = E("L"); check('CHAIN', len(l) >= 5 and all(x[1] < .55 for x in l), ', '.join(f'{x[0]} {x[1]} m (they stand {x[4]} apart)' for x in l))
    sl = E("SL"); runs = {}
    big = sorted(x[2] for x in sl); check('FEET', big and big[int(len(big) * .9)] < 1.6, f'planted shoes move {sum(big) / max(1, len(big)):.2f} cm a frame on average, 9 of 10 frames under {big[int(len(big) * .9)]:.2f} cm')
    E("H.place([]);H.step(40);H.home();H.place([[4.4,0]]);H.step(12);L=[];H.inp.melee=1;H.inp.meleeHeld=1;H.step(60);window.HP4=VZN.scene.combat.foes[0].hp;H.inp.meleeHeld=0;H.step(40)"); l = E("HP4-VZN.scene.combat.foes[0].hp"); check('HEAVY', l > 100, f'from 4.4 m it took {l}'); E("H.step(50)")
    p0 = E("(()=>{H.place([]);H.step(40);H.home();H.step(12);const p=VZN.scene.player.pos;window.P0=[p.x,p.z];H.tap('melee');H.step(40);return Math.hypot(p.x-P0[0],p.z-P0[1])})()"); check('ALONE', p0 < 1.2, f'nobody there: he moves {p0:.2f} m')
    E("H.home();H.place([[1.8,-.75],[1.8,.75]]);H.step(12);L=[];H.inp.x=1;H.tap('melee');H.step(12);H.inp.x=0"); l = E("L"); check('PICK', l and l[0][2] == 1, f'stick to the right: he hit number {l[0][2] if l else None} (1 = the one on the right)'); E("H.step(50)")
    j = E("(()=>{H.place([]);H.step(30);H.home();H.place([[1.3,0]]);H.step(12);H.tap('melee');let m=0;for(let i=0;i<30;i++){H.step(1);m=Math.max(m,Math.abs(VZN.scene.player.ch.limbs.J?.x||0))}return m})()"); check('JOLT', j > .08, f'the jab kicks back {j * 57.3:.0f} deg at the shoulder')
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
