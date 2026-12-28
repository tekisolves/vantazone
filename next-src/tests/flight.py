# 0.85 VANTA FLIGHT: the glide (real physics, no timer), the flight, and everything he can do up there.
import json, sys
from _studio import studio
ok = True
def chk(c, m):
    global ok
    print(('ok   ' if c else 'FAIL ') + m + (f'   [{len(errs)} errors]' if errs else '')); ok &= bool(c)
with studio(200, 160) as (E, pg, errs):
    E("""(()=>{const S=VZN.scene,P=S.player,g=S.worldGround;window.P=P;
      H.air=(h=60,x=260,z=160,yaw=0)=>{P.flight.leave();P.kneelT=0;P.crash=false;P.actT=0;P.fighter.stop?.();P.ch.clearFull();H.home(yaw);for(const k in H.inp)H.inp[k]=0;P.pos.set(x,g(x,z)+h,z);P.prevY=P.pos.y;P.ground=false;P.air=.5;P.vx=P.vy=P.vz=0;P.pitch=0;P.prevJump=false;P.rushE=1;P.stam=1;H.step(2)};
      H.glide=(h,x,z,yaw)=>{H.air(h,x,z,yaw);H.inp.jump=1;H.step(1);H.inp.jump=0;H.step(1)};
      H.fly=(h,x,z,yaw)=>{H.glide(h,x,z,yaw);H.step(6);H.inp.roll=1;H.step(1);H.step(70)};
      H.boost=on=>{if(on)H.inp.roll=1;H.inp.rollHeld=on?1:0};
      H.st=()=>({m:P.mode,v:P.flight.v,y:P.pos.y,alt:P.pos.y-g(P.pos.x,P.pos.z),vy:P.vy,x:P.pos.x,z:P.pos.z,stam:P.stam,E:P.rushE,F:P.ch.state.F,fin:Number.isFinite(P.pos.x+P.pos.y+P.pos.z+P.vx+P.vy+P.vz)});
      const B=['pelvis','spine_01','spine_03','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','thigh_l','thigh_r','calf_l','calf_r','Head'].map(n=>[n,P.ch.nodes[n+'_'+P.ch.tag]]);let last=null;
      H.snap=n=>{let w=[0,''];for(let i=0;i<n;i++){H.step(1);const q=B.map(([k,b])=>b.rotationQuaternion.clone());if(last)q.forEach((a,j)=>{const b=last[j],d=Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w),g=2*Math.acos(Math.min(1,d))*57.3;if(g>w[0])w=[g,B[j][0]+'@'+i]});last=q}return w};H.snap0=()=>{last=null};
      H.trace=(n,k=5)=>{const o=[];for(let i=0;i<n;i+=k){H.step(k);o.push(H.st())}return o}})()""")
    T = lambda n, k=5: [x for i in range(0, n, 40) for x in E(f"H.trace({min(40, n - i)},{k})")]   # (in short calls: the software graphics chip here gives up on one that runs for seconds)
    # 1 the glide
    E("H.glide(70)"); s = T(600, 10); G = 13
    chk(all(x['m'] == 'glide' for x in s) and s[-1]['stam'] == 1, f"glide: 10 s, still up ({s[-1]['alt']:.0f} m), no stamina used"); ring = E("[...document.querySelectorAll('canvas')].filter(c=>c.width===88).map(c=>c.style.opacity).join()")
    chk(ring in ('0', ''), f"no timer ring while gliding ({ring!r})"); chk(.4 < -s[-1]['vy'] < 2 and 9 < s[-1]['v'] < 15, f"level glide: {s[-1]['v']:.1f} m/s forward, sinking {-s[-1]['vy']:.1f} m/s")
    E("H.glide(110)"); a = E("H.st()"); E("P.pitch=.9"); d = T(150); E("P.pitch=-.7"); u = T(200); top = max(x['y'] for x in u); low = min(x['y'] for x in u); en = [x['y'] + x['v'] ** 2 / 2 / G for x in d + u]
    chk(max(x['v'] for x in d) > 26, f"dive: speeds up to {max(x['v'] for x in d + u):.0f} m/s"); chk(top - low > 5 and top < a['y'], f"pull up: climbs {top - low:.0f} m back, but never to where he began ({a['y'] - top:.0f} m lower)")
    chk(all(b <= c + .6 for c, b in zip(en, en[1:])), "energy only ever goes down in a glide"); E("H.glide(60);H.step(30);H.inp.x=1"); y0 = E("P.bodyYaw"); T(60); chk(E("P.flight.turn") > .4 and E("P.flight.bank") < -.2, "turning right: heading turns, body banks right")
    # 2 flight
    E("H.fly(60)"); h = T(120); chk(h[-1]['m'] == 'fly' and h[-1]['v'] < .4 and abs(h[-1]['y'] - h[-5]['y']) < .1, f"let go of everything: hovers ({h[-1]['v']:.2f} m/s)")
    E("H.inp.jump=2"); r = T(60); E("H.inp.jump=0"); T(60); chk(r[-1]['y'] - r[0]['y'] > 8, f"UP: rises {r[-1]['y'] - r[0]['y']:.0f} m in a second"); E("H.inp.crouchHeld=1"); r = T(60); E("H.inp.crouchHeld=0"); chk(r[-1]['y'] - r[0]['y'] < -8, "DOWN: sinks"); 
    E("H.inp.y=1"); c = T(90); un = E("P.handsFree?1.16:1"); chk(18 * un < c[-1]['v'] < 23 * un, f"stick: cruises at {c[-1]['v']:.0f} m/s"); E("H.inp.sprint=true"); c = T(90); chk(35 * un < c[-1]['v'] < 40 * un, f"sprint: {c[-1]['v']:.0f} m/s"); E("H.inp.sprint=false;H.fly(90,60,160,1.57);H.inp.y=1;H.boost(1)"); b = T(120); chk(b[-1]['v'] > 74, f"boost: {b[-1]['v']:.0f} m/s (the Rush is 45)")
    chk(b[-1]['E'] > .99, "boosting costs no energy"); E("H.inp.x=1"); y0 = E("P.yaw"); T(60); chk(.8 < E("P.yaw") - y0 < 1.7, f"stick steers a boost ({(E('P.yaw') - y0) * 57.3:.0f} deg in a second)"); E("H.inp.x=0;H.boost(0);H.inp.y=0"); b = T(150); chk(b[-1]['v'] < 1, "let go: stops into a hover")
    E("P.pitch=-.6;H.inp.y=1"); y0 = E("P.pos.y"); T(60); chk(E("P.pos.y") - y0 > 6, "forward follows the look: looking up climbs")
    # 3 smooth: the worst turn of any joint in one frame, all the way through
    E("H.air(80);H.step(30);H.snap0()"); w = [('into the glide', E("(()=>{H.inp.jump=1;return H.snap(50)})()")), ('glide to flight', E("(()=>{H.inp.roll=1;return H.snap(50)})()")), ('boost', E("(()=>{H.inp.y=1;H.boost(1);return H.snap(70)})()")), ('hard turn', E("(()=>{H.inp.x=1;return H.snap(40)})()")), ('stop', E("(()=>{H.inp.x=0;H.inp.y=0;H.boost(0);return H.snap(80)})()")), ('power up', E("(()=>{H.inp.guardHeld=1;return H.snap(60)})()"))]
    for n, (g, j) in w: chk(g < 30, f"{n}: no joint turns more than {g:.0f} deg in a frame ({j})")
    # 4 the ground, buildings, the edge
    E("H.fly(3,60,160,1.57);H.inp.y=1;H.boost(1)"); s = T(240, 2); chk(all(x['m'] == 'fly' and x['fin'] for x in s) and min(x['alt'] for x in s) > .1, f"skims the land at {max(x['v'] for x in s):.0f} m/s for 4 s and never touches it (lowest {min(x['alt'] for x in s):.2f} m)")
    wall = E("""(()=>{const S=VZN.scene,G=S.worldGround;for(const c of S.worldCols){const z=(c.z0+c.z1)/2,x=c.x0-14,g=G(x,z);if(c.top-g<7||c.z1-c.z0<5)continue;if(S.worldCols.some(o=>o!==c&&o.top>g+2&&o.x1>x-2&&o.x0<c.x0-.2&&o.z0<z+1.5&&o.z1>z-1.5))continue;return {x,z,x0:c.x0,y:g,top:c.top}}})()""")
    E(f"H.fly(3,{wall['x']},{wall['z']},1.5708);H.inp.y=1;H.boost(1)"); s = T(50, 1); chk(all(x['fin'] for x in s) and not any(x['x'] > wall['x0'] - .2 and x['y'] < wall['top'] - .5 for x in s), "boosting into a building: stopped by it, not through it")
    E("H.fly(20);H.inp.crouchHeld=1"); s = T(240); chk(s[-1]['m'] == 'walk' and s[-1]['alt'] < .6, "DOWN to the ground: he lands and walks"); E("H.inp.crouchHeld=0")
    E("H.fly(40);H.inp.jump=2;H.step(3);H.inp.jump=0;H.step(4);H.inp.jump=2;H.step(2);H.inp.jump=0"); chk(E("P.mode") == 'glide', "double tap jump: back to a glide")
    # 5 the fight, from the air
    E("H.fly(9,340,68);P.rushE=.2;H.inp.guardHeld=1"); T(100); chk(E("P.mode") == 'fly' and E("P.rushE") > .5 and E("P.blocking") == 'charge', f"charges up in the air ({E('P.rushE'):.2f} from .2)"); E("H.inp.guardHeld=0;H.step(20)")
    foe = "H.place([[%s,0,900]]);H.step(3);window.f0=VZN.scene.combat.foes[0];f0.hp=900;"
    E("H.fly(5,340,68,-1.2);" + foe % 3); E("H.tap('melee')"); T(50); chk(E("f0.hp") < 900 and E("P.mode") == 'fly', f"punch from 5 m up: comes down and lands it ({900 - E('f0.hp'):.0f})")
    E("H.fly(6,340,68,-1.2);" + foe % 5); E("H.tap('pulse')"); T(90); chk(E("f0.hp") < 900, f"push from the air ({900 - E('f0.hp'):.0f})"); E("H.step(240);H.fly(8,340,68,-1.2);" + foe % 6); E("H.inp.pulse=1;H.inp.pulseHeld=1"); T(120); chk(E("P.wardK") > .5, "the Almighty held in the air"); E("H.inp.pulseHeld=0"); T(80); chk(E("f0.hp") < 900, f"and let go ({900 - E('f0.hp'):.0f})")
    E("H.fly(6,340,68,-1.2);P.pitch=.5;" + foe % 9); E("H.inp.melee=1;H.inp.meleeHeld=1"); T(110); chk(E("P.coilK") > .9, "a loaded fist in the air"); E("(()=>{const q=f0.ch.root.position;P.yaw=Math.atan2(q.x-P.pos.x,q.z-P.pos.z);P.pitch=Math.atan2(P.pos.y-q.y,Math.hypot(q.x-P.pos.x,q.z-P.pos.z))})();0"); T(5);   # (aim AT him: where he hovers depends on how fast he got there)
    E("H.inp.meleeHeld=0"); T(70); chk(E("f0.hp") < 900, f"and the strike ({900 - E('f0.hp'):.0f})")
    E("H.glide(20,340,68);H.step(30)"); E("H.tap('melee')"); T(10); chk(E("P.mode") == 'fly', "attacking out of a glide: the Vanta catches him in a hover")
    E("H.place([]);H.fly(12,340,68,-1.2);H.inp.aim=true"); T(80); n0 = E("VZN.scene.combat.arms.ammo[VZN.scene.combat.arms.cur]"); E("H.inp.fire=true;H.step(10);H.inp.fire=false"); chk(E("P.aiming") and E("P.flight.stand") and E("P.shotT") < 1, "aims and shoots from a hover"); E("H.inp.aim=false")
    E("H.fly(45,260,160,3.1416);H.place([[22,0,900],[24,.1,900]]);window.f0=VZN.scene.combat.foes[0];f0.hp=900;P.pitch=1.15;H.inp.y=1;H.boost(1)"); s = T(90, 2); chk(any(x['m'] == 'walk' and x['F'] == 'Fly_Land' for x in s), "a boost into the ground: the meteor landing"); chk(E("VZN.scene.combat.foes.some(f=>f.hp<900&&!f.parked)"), "and it throws whoever is there"); E("H.boost(0);H.inp.y=0"); T(90); chk(E("P.mode") == 'walk' and not E("P.ch.state.F"), "he gets up again")
    # 0.86 no wings: the Rush's own effects, on him and not behind him
    E("H.fly(60,60,160,1.57);H.inp.y=1;H.boost(1)"); T(100); q = E("(()=>{const g=n=>VZN.scene.getMeshByName(n),h=P.ch.nodes['pelvis_'+P.ch.tag].getAbsolutePosition();return {ink:!!g('vantaInk'),arcs:g('rushArcs').isEnabled(),lane:g('rushStreak').isEnabled(),off:g('rushArcs').position.subtract(h).length()}})()"); chk(not q['ink'] and q['arcs'] and q['lane'] and q['off'] < .05, f"a boost wears the Rush: arcs {q['off'] * 100:.0f} cm from his hips, light behind him, no wings"); E("H.boost(0);H.inp.y=0")
    # 6 the story lock, and nothing left over
    E("P.flight.unlocked=false;H.glide(50);H.step(10);H.boost(1);H.step(30)"); chk(E("P.mode") == 'glide', "flight locked (story): he can still only glide"); E("P.flight.unlocked=true;H.boost(0)")
    E("H.home();P.flight.leave();P.mode='walk';for(const k in H.inp)H.inp[k]=0;H.step(120)"); chk(not E("['rushArcs','rushStreak','rushBoom'].some(n=>VZN.scene.getMeshByName(n).isEnabled())") and E("Object.entries(P.ch.nodes).length") > 0 and E("P.ch.clipFixes") == 0, "back on the ground: the power is gone, no bad poses")
print('errors', errs[:4]); print('RESULT', 'PASS' if ok and not errs else 'FAIL')
