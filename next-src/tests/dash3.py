# THE DASH, MEASURED (0.110): the step, the build-up, the cruise and the two vanishes; a trooper on the same legs.
# usage: python3 next-src/tests/dash3.py   (server on :8765 at the repo root)
import sys
from _studio import studio
bad = []
def ok(n, v, note=''): print(('ok  ' if v else 'FAIL'), n, note, flush=True); v or bad.append(n)
with studio(200, 200, url='http://localhost:8765/next/index.html?ring=duel&tod=day&gun=pistol') as (E, pg, errs):
    E("""(()=>{const S=VZN.scene;window.P=S.player;window.F=S.combat.foes[0];F.passive='still';H.flat=[0,0];window.gone=()=>{F.dead=99;F.root.setEnabled(false)};
      window.wide=()=>{const l=Math.hypot(P.pos.x,P.pos.z);if(l>9){P.pos.x=0;P.pos.z=-6}};window.sp=()=>Math.hypot(P.vx,P.vz);
      window.run=(n,f)=>{let m=0,o=[];for(let i=0;i<n;i++){H.step(1);const v=f();o.push(v);wide()}return o};
      window.fresh=()=>{H.home(0);P.rushE=1;P.rushIdle=9;P.flashCd=0;H.step(40)}})()""")
    E("gone();fresh()")
    d = E("(()=>{let s=0;H.inp.y=1;H.inp.roll=1;return run(16,()=>s+=sp()/60)})()"); ok('a tap is a step, not a teleport: 2.5 to 4.5 m in a quarter of a second', 2.5 < d[-1] < 4.5, round(d[-1], 2))
    v = E("run(60,sp)"); ok('and he comes out of it running', 4 < v[-1] < 8, round(v[-1], 1))
    E("fresh()"); v = E("(()=>{H.inp.y=1;H.inp.roll=1;H.inp.rollHeld=1;return run(190,sp)})()")
    ok('held, he builds: about 20 after half a second of it, 35+ after two', v[40] < 24 and v[70] < 30 and v[135] > 32, [round(v[i], 1) for i in (20, 40, 70, 100, 135, 185)])
    ok('never a jump in speed once he is running', max(abs(v[i + 1] - v[i]) for i in range(20, 189)) < 1.2)
    E("fresh()"); v = E("(()=>{H.inp.y=1;H.inp.roll=1;H.inp.rollHeld=1;run(75,sp);H.inp.rollHeld=0;return run(90,sp)})()"); e = E("P.rushE")
    ok('let go, still pushing: he keeps it', max(v) - min(v) < 2 and min(v) > 18, [round(v[0], 1), round(v[-1], 1), 'meter', round(e, 2)])
    v = E("(()=>{H.inp.y=0;return run(80,sp)})()"); ok('let go of the stick: he stops', v[-1] < .5, round(v[-1], 2))
    # the vanishes
    E("F.dead=0;F.root.setEnabled(true);fresh();H.place([[6.2,0]]);H.step(3);VZN.scene.combat.duel.lock.take(F,true);H.step(5)")
    ok('locked on', E("!!P.lockOn")); e0 = E("P.rushE")
    E("H.inp.y=1;H.inp.roll=1;H.step(14);H.inp.y=0"); d = E("Math.hypot(P.pos.x-F.root.position.x,P.pos.z-F.root.position.z)"); ok('out of reach, pushing in: in front of him in a blink', d < 2.1, [round(d, 2), 'cost', round(e0 - E("P.rushE"), 2)])
    E("H.home(0);P.rushE=1;H.step(30);H.place([[1.7,0]]);H.step(3);VZN.scene.combat.duel.lock.take(F,true);H.step(10);window.hp=P.vitals.hp;F.fighter.start('jab')")
    for i in range(80):
        t = E("F.fighter.toHit")
        if 0 <= t < .2: break
        E("H.step(1)")
    E("H.inp.roll=1;H.step(6)"); s = E("(()=>{const q=F.root.position,x=P.pos.x-q.x,z=P.pos.z-q.z;return [x*Math.sin(F.yaw)+z*Math.cos(F.yaw),Math.hypot(x,z)]})()")
    ok('a blow about to land: he is behind the man', s[0] < -.5, [round(x, 2) for x in s]); E("H.step(40)"); ok('and it missed', E("P.vitals.hp>=hp"))
    E("fresh();H.place([[2.2,0]]);H.step(5);P.rushE=.05"); E("H.inp.y=1;H.inp.roll=1;H.step(2)"); ok('no Signal, no vanish', E("!P.vanish"))
    # a trooper on the same legs
    E("H.home(0);H.place([[9,0]]);VZN.scene.combat.duel.lock.drop();F.clearFull();F.restF=null;F.brain.think=()=>true;F.noGun=true;window.w=0")
    r = E("(()=>{const o=[];for(const v of [1.4,3.8]){H.place([[9,0]]);F.clearFull();F.off2-=5;const mv=()=>{F.moveBy(v/60,0);F.yaw=Math.PI/2;F.mind='fight'};for(let i=0;i<70;i++){mv();F.gait(v);F.stand();H.step(1)}const t=[];for(let i=0;i<40;i++){mv();F.gait(v);F.stand();H.step(1);t.push(F.stride.ph[1])}o.push([F.stride.k,F.stride.v,t.some((x,i)=>i&&((x-t[i-1]+1)%1)>.2),F.state.L,F.state.F])}return o})()")
    ok('a trooper walks and runs on the same legs', all(a[0] > .9 and not a[2] for a in r) and abs(r[0][1] - 1.4) < .3, r)
    ok('no errors', not errs, errs[:3])
print('ALL GOOD' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
