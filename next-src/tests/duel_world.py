# THE FIGHT IN THE OPEN WORLD (0.108): high and low, guard, parry, the stances and the Lance in Explore, against many, with guns, walls, slopes and roofs.
# (The rules themselves are tested in ring.py and unit/duel.mjs.)      usage: python3 next-src/tests/duel_world.py [film]   (server on :8765 at the repo root)
import os, sys, time
from _studio import studio, shot, strip
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(9), t, flush=True)
FILM = 'film' in sys.argv; OUT = os.environ.get('VZ_SHOTS', '/tmp') + '/world_'
with studio(420 if FILM else 320, 300, world=FILM) as (E, pg, errs):
    E("""(()=>{const S=VZN.scene,P=S.player,C=S.combat,D=C.duel;Object.assign(window,{S,P,C,D,F:C.foes,A:D.art});const T=THINK;C.brain.think=()=>false;
      H.go=(spots,think=true)=>{H.inp.guardHeld=H.inp.crouchHeld=H.inp.meleeHeld=0;P.vitals.reset();P.fighter.stop();A.cancel();D.lock.drop();D.lock.steer(1,0);D.turnT=0;H.home();P.rushE=1;P.ch.holster.snap(true);H.place(spots);C.brain.think=think?T:()=>false;for(const f of F){f.eng=false;f.readCombo=undefined;f.punchCd=undefined;f.artCd=9;f.blockT=0;f.strung=0;f.wake=0;if(!f.parked&&think){f.mind='move';f.spot=null;f.seen={x:P.pos.x,z:P.pos.z}}}H.step(8);D.log.length=0};
      window.ALL=0;const h=P.vitals.hurt;P.vitals.hurt=(n,q)=>{const a=P.vitals.hp+P.vitals.shield;h(n,q);ALL+=a-P.vitals.hp-P.vitals.shield};
      window.BN=(c,n)=>c.nodes[n+'_'+c.tag].getAbsolutePosition();window.DI=f=>Math.hypot(f.root.position.x-P.pos.x,f.root.position.z-P.pos.z)})();0""")
    lance = lambda hold=80, more=0: E(f"H.inp.melee=1;H.inp.meleeHeld=1;H.step({hold});H.inp.meleeHeld=0;H.step(10);if({more}){{H.inp.melee=1;H.inp.meleeHeld=1;H.step({more});H.inp.meleeHeld=0}}H.step(60)")
    # ---- five of them close by: at most three with their fists, one at a time, the rest keep their guns
    E("H.go([[1.8,0],[2.6,.6],0,[12,.1],[3,-.6]]);H.tap('melee');H.step(30)"); most = 0; both = 0; blows = 0; last = None; far = set(); behind = 0; n = 0
    for i in range(420):
        E("H.step(3);if(P.vitals.hp<60)P.vitals.reset();for(const f of F)if(!f.parked)f.hp=900")
        if i % 60 == 30: E("H.tap('melee')")
        r = E("(()=>{const e=F.filter(f=>f.eng),b=e.filter(f=>f.fighter?.toHit>0);return [e.length,b.length,b[0]?F.indexOf(b[0])+b[0].fighter.name:null,e.every(f=>!f.gear||!f.gear.root.isEnabled(false)),F[3].eng||!F[3].gear.root.isEnabled(false),e.filter(f=>f!==P.lockOn).map(f=>{const q=f.root.position,a=Math.atan2(q.x-P.pos.x,q.z-P.pos.z)-P.yaw;return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))})]})()")
        most = max(most, r[0]); both = max(both, r[1]); far.add((r[3], bool(r[4])))
        if r[2] and r[2] != last: blows += 1
        last = r[2]
        for a in r[5]: n += 1; behind += a > 1.7
    check('TURNS', 2 <= most <= 3 and both == 1 and blows >= 5, f'at most {most} round him with their fists, never more than {both} striking at once, {blows} blows in 21 s'); check('GUNS', (True, True) not in far, 'whoever fights with his hands has put his gun away, the marksman keeps his'); check('IN VIEW', behind < n * .2, f'the others wait behind his back {behind / max(1, n):.0%} of the time')
    r = E("(()=>{const e=F.filter(f=>f.eng);let m=9;for(const a of e)for(const b of e)if(a!==b)m=Math.min(m,a.root.position.subtract(b.root.position).length());return m})()"); check('ROOM', r > .7, f'the nearest two of them stand {r:.1f} m apart')
    # ---- the guard turns to whoever is about to strike (his jab can fall short: then he tries again; one that gets through is a failure)
    for _q in range(4):
        E("H.go([[1.8,0],[1.9,1.5]]);H.tap('melee');H.step(50);D.lock.take(F[0]);H.step(10);F[1].eng||H.step(30);F[1].blockT=0;F[1].hitT=0;D.turnT=9;F[0].punchCd=F[1].punchCd=9;F[0].fighter?.stop();P.fighter.stop();P.vitals.reset();H.step(4);F[1].fighter.start('jab');D.log.length=0;ALL=0"); seen = 0
        for i in range(60):
            t = E("F[1].fighter.toHit")
            if t < 0: break
            if t < .12: E("H.inp.guardHeld=1")
            E("H.step(1)")
        E("H.step(2)")
        if E("ALL>0||D.log.includes('PARRY')"): break
    check('MEET HIM', E("D.log.includes('PARRY')") and E("ALL") == 0, f'a jab from the side, guard raised at the last moment: {E("D.log.slice(-3)")}'); E("H.inp.guardHeld=0")
    # ---- walking away, and drawing a gun
    E("H.go([[1.8,0]]);H.tap('melee');H.step(40)"); a = E("[!!P.lockOn,F[0].eng]"); E("F[0].hp=900;H.inp.y=-1;for(let i=0;i<30;i++){F[0].punchCd=9;H.step(4)}"); b = E("!!P.lockOn"); E("H.inp.y=0"); check('LEAVE', a == [True, True] and not b, f'in the fight {a}; backing off for two seconds it lets go ({b})')
    E("H.go([[1.8,0]]);H.tap('melee');H.step(40);H.inp.aim=1;H.step(40)"); r = E("[!!P.lockOn,P.ch.holster.inHand,P.aiming]"); E("H.inp.aim=0"); check('DRAW', r == [False, True, True], f'aiming in the middle of it: locked {r[0]}, gun in hand {r[1]}, aiming {r[2]}')
    E("H.go([[1.8,0]]);H.tap('melee');H.step(40);H.inp.aim=0;P.ch.holster.snap(true);P.fighter.stop();D.lock.take(F[0]);H.step(3);D.turnT=9;F[0].punchCd=9;D.form(0);H.step(10);{const I=S.input,o=I.poll;I.poll=function(d){o.call(I,d);I.holster=!!H.HH;I.stance=false;H.HH=0}}H.HH=1;H.step(12)"); r = E("[D.form(),P.ch.state.F,P.ch.holster.inHand]"); E("D.lock.drop();D.form(0);H.step(3);H.HH=1;H.step(40)"); q = E("P.ch.holster.inHand"); check('H', r[0] == 1 and r[2] is False and q, f'H in a fight: {r}; H on his own draws the gun: {q}')
    # ---- the Lance
    E("H.go([[7,0]],false);F[0].hp=900"); lance(); r = 900 - E("F[0].hp"); check('LANCE', 180 < r < 420, f'a full one at 7 m took {r}')
    E("H.go([[6,0,100],[9,.02,100],[12,-.02,100]],false)"); lance(80, 90); r = E("F.slice(0,3).filter(f=>f.dead||f.hp<=0).length"); check('LINE', r >= 2, f'three men of 100 in a line, the beam held: {r} down')
    E("H.go([[1.9,0],[3.2,.9]],false);F[0].punchCd=F[1].punchCd=9;D.turnT=9;P.ch.holster.snap(false);H.step(5)"); lance(); r = E("[P.ch.holster.inHand,900-F[0].hp]"); check('GUN AWAY', r[0] is False and r[1] > 150, f'held with the gun in his hand: it goes away first, took {r[1]}')
    E("H.go([0,0,[5,0]]);F[2].mind='hide';F[2].wait=99;H.step(60)"); s0 = E("[F[2].kit2.hp,F[2].kit2.upK]"); lance(); r = E("[F[2].kit2.hp,900-F[2].hp]"); check('SHIELD', s0[1] > .5 and r[0] < s0[0] * .3, f'a raised shield: {s0[0]} -> {r[0]}, the man behind it took {r[1]}')
    E("H.go([]);H.inp.melee=1;H.inp.meleeHeld=1;H.step(60)"); a = E("A.st"); E("H.inp.pulse=1;H.inp.meleeHeld=0;H.step(3)"); b = E("A.st"); check('LET BE', a == 'hold' and not b, f'another power pressed while he holds it: {a} -> {b}'); E("H.step(120)")
    E("H.go([[14,0]],false);H.inp.melee=1;H.inp.meleeHeld=1;H.step(70);ALL=0;for(let i=0;i<4;i++){C.brain.fire(F[0],false);H.step(20)}"); r = E("ALL"); E("H.inp.meleeHeld=0;H.step(90)"); check('WHEEL', r == 0, f'four bolts at the turning wheel took {r}')
    # (in the air and on a wall it is still the loaded fist: tests/flight.py)
    # ---- walls, slopes, roofs
    w = E("""(()=>{const g=S.worldGround;let best=null;for(const c of S.worldCols){if(c.bot!==undefined||c.circ||c.x1-c.x0<4||c.z1-c.z0<4||c.top-g(c.x0,c.z0)<3)continue;const z=(c.z0+c.z1)/2,x=c.x0-6;if(Math.abs(g(x,z)-g(c.x0-.5,z))>.4)continue;if(S.worldCols.some(d=>d!==c&&d.x1>x-1.5&&d.x0<c.x0-.05&&d.z1>z-1.5&&d.z0<z+1.5))continue;if(!C.brain.free(x,z,g(x,z)))continue;best=[x,z,c.x0];break}return best})()""")
    if w:
        E(f"H.go([],false);P.pos.set({w[0]},S.worldGround({w[0]},{w[1]}),{w[1]});P.yaw=P.bodyYaw=Math.PI/2;P.pitch=0;H.step(30);H.inp.melee=1;H.inp.meleeHeld=1;H.step(80);H.inp.meleeHeld=0;window.TX=0"); hit = 0
        for i in range(30): E("H.step(1)"); hit = hit or E("A.st==='beam'&&A.solid?A.tip.x:0")
        check('WALL', abs(hit - w[2]) < .5, f'the beam stops on the wall: {hit:.1f}, the wall is at {w[2]:.1f}')
    else: check('WALL', False, 'no wall found to test on')
    def balance(place):
        E(place + ";H.step(40);H.inp.melee=1;H.inp.meleeHeld=1"); mid = []; pop = 0; y0 = None; st = set(); gap = 0
        for i in range(150):
            if i == 85: E("H.inp.meleeHeld=0")
            E("H.step(1)"); r = E("(()=>{const p=BN(P.ch,'pelvis'),l=BN(P.ch,'ball_l'),r=BN(P.ch,'ball_r'),dx=l.x-r.x,dz=l.z-r.z,G=P.ch.feet.floor||S.worldGround;return [A.st,((p.x-r.x)*dx+(p.z-r.z)*dz)/(dx*dx+dz*dz),p.y,Math.max(Math.abs(l.y-G(l.x,l.z)),Math.abs(r.y-G(r.x,r.z)))]})()")
            if r[0]: mid.append(r[1]); st.add(r[0])
            if r[0] == 'hold': gap = max(gap, r[3])
            if y0 is not None: pop = max(pop, abs(r[2] - y0) * 100)
            y0 = r[2]
        return dict(mid=(round(min(mid or [0]), 2), round(max(mid or [0]), 2)), pop=round(pop, 1), feet=round(gap * 100, 1), st=sorted(st))
    slope = E("""(()=>{const g=S.worldGround;for(let i=0;i<4000;i++){const x=80+(i*37%360),z=60+(i*91%380);const a=Math.abs(g(x+1,z)-g(x-1,z))/2,b=Math.abs(g(x,z+1)-g(x,z-1))/2;if(a+b>.28&&a+b<.4&&C.brain.free(x,z,g(x,z))&&!S.worldCols.some(c=>x>c.x0-3&&x<c.x1+3&&z>c.z0-3&&z<c.z1+3))return [x,z]}return null})()""")
    at = lambda x, z, y='S.worldGround(%s,%s)': "H.go([],false);P.pos.set(%s,%s,%s);P.vx=P.vz=P.vy=0" % (x, y % (x, z) if '%' in y else y, z)
    r = balance(at(*slope)); check('SLOPE', r['mid'][0] > .15 and r['mid'][1] < .85 and r['pop'] < 5 and r['feet'] < 14 and 'beam' in r['st'], f'on a hillside: {r}')
    roof = E("""(()=>{for(const c of S.worldCols)if(c.bot===undefined&&!c.circ&&c.x1-c.x0>6&&c.z1-c.z0>6&&c.top-S.worldGround(c.x0,c.z0)>3&&c.top-S.worldGround(c.x0,c.z0)<14){const x=(c.x0+c.x1)/2,z=(c.z0+c.z1)/2;if(!S.worldCols.some(d=>d!==c&&d.x1>x-3&&d.x0<x+3&&d.z1>z-3&&d.z0<z+3&&d.top>c.top))return [x,z,c.top]}return null})()""")
    r = balance(at(roof[0], roof[1], str(roof[2] + .02))); fy = E("S.getMeshByName('fxLanceFloor')?.position.y"); check('ROOF', r['mid'][0] > .15 and r['mid'][1] < .85 and r['feet'] < 14 and 'beam' in r['st'] and fy is not None and abs(fy - roof[2]) < .2, f'on a roof: {r}, the seal on the floor is at {fy}, the roof at {roof[2]:.2f}')
    # ---- the lancer's charge, met at the last moment
    E("H.go([0,[11,0]]);F[1].mind='wind';F[1].wait=.4;F[1].ldir=P.pos.subtract(F[1].root.position).normalize();F[1].ldir.y=0;F[1].lgo=15;F[1].lran=0;F[1].lhit=false;ALL=0")
    for i in range(140):
        d = E("DI(F[1])")
        if d < 3.2: E("H.inp.guardHeld=1")
        E("H.step(1)")
        if E("F[1].lhit"): break
    r = E("[D.log.slice(-2),ALL,P.knocked>0,F[1].hitT]"); E("H.inp.guardHeld=0"); check('CHARGE', 'PARRY' in r[0] and r[1] == 0 and not r[2], f"the lancer's charge, guard raised as it arrives: {r}")
    # ---- the dark Lance, once, from one of them
    E("H.go([0,0,0,0,[4.5,0]]);D.lock.take(F[4]);F[4].artCd=0;D.dice=()=>.5"); st = set(); g = set()
    for i in range(240): E("H.step(2);if(P.vitals.hp<60)P.vitals.reset();0"); st.add(E("F[4].lance?.st||null")); 
    E("D.dice=Math.random"); check('THEIRS', 'beam' in st, f'the dark Lance: {sorted(map(str, st))}'); E("H.step(60)"); check('GUN BACK', E("F[4].lance.st===null&&(F[4].eng||F[4].gear.root.isEnabled(false))"), 'and afterwards he has his gun, or is still in the fight')
    # ---- left to itself for a minute, everything on, buttons at random
    E("H.go([[3,0],[5,.7],[8,-.5],[20,.2],[4,-.9]]);let _s=7;window.RN=()=>(_s=_s*16807%2147483647)/2147483647;0")
    for i in range(240):
        E("(()=>{const r=RN();const I=H.inp;I.x=RN()*2-1;I.y=RN()*2-1;if(r<.35)H.tap('melee');else if(r<.5){I.melee=1;I.meleeHeld=1}else if(r<.6)I.meleeHeld=0;else if(r<.7)I.guardHeld=1;else if(r<.8)I.guardHeld=0;else if(r<.84){I.roll=1}else if(r<.87){I.pulse=1}else if(r<.9){I.jump=1}else if(r<.93)I.fire=1;else I.fire=0;H.step(12);if(P.vitals.hp<40)P.vitals.reset()})()")
    r = E("[Number.isFinite(P.pos.x+P.pos.y+P.pos.z+P.yaw),VZN.SAFE.count,P.ch.clipFixes]"); E("H.inp.fire=0;H.inp.x=H.inp.y=0;H.inp.guardHeld=H.inp.meleeHeld=0;H.step(400)"); q = E("[A.st,P.artOn,P.blocking,P.coilK]"); check('SOAK', r[0] and r[1] == 0 and q[0] is None and not q[1] and not q[2] and q[3] < 0, f'48 s of random buttons against five: {r}, and all of it let go afterwards {q}')
    check('ERRORS', not errs and E("VZN.SAFE.count") == 0, str(errs[:3]) + str(E("VZN.SAFE.list.slice(0,3).map(x=>x.where+': '+x.msg)")))
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
