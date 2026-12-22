# 0.88 the wreck: craters are real, trees fall and lie, everything heals when you've gone. python3 tests/wreck.py [film]
import sys, json; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from _studio import studio, shot, strip
film = 'film' in sys.argv; q = 'low&phone' if 'phone' in sys.argv else 'mid'; ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with studio(480, 270, world=True, q=q) as (E, pg, errs):
    if not film: E("VZN.engine.setHardwareScalingLevel(5);0"); shot = lambda E: None
    E("window.P=VZN.scene.player;window.S=VZN.scene;window.W=S.wreck;window.gnd=S.worldGround;window.T=S.nature;P.vitals.hurt=()=>{};0")
    E("H.spot=(x,z,yaw,d=7)=>{P.flight.leave?.();P.mode='walk';P.pos.set(x,gnd(x,z),z);P.vx=P.vz=P.vy=0;P.yaw=P.bodyYaw=yaw;P.pitch=-.05;H.view.off=false;H.view.a=.9;H.view.d=d;H.view.h=8;H.view.th=0;H.step(4)};for(const m of S.meshes)m.layerMask=0x0FFFFFFF;0")
    # 1 a crater you can stand in
    E("H.spot(262,152,-1.2,11)"); a = E("gnd(265,152)"); T = [shot(E)]
    E("S.damage.ground({x:265,y:gnd(265,152),z:152},1)"); 
    for n in (1, 3, 6, 14, 40): E(f"H.step({n})"); T.append(shot(E))
    b = E("gnd(265,152)"); chk(a - b > 1.2, f"a full blow digs {a - b:.1f} m into the land, for everybody")
    r = E("(()=>{P.pos.set(265,gnd(265,152),152);P.yaw=P.bodyYaw=1;H.inp.y=1;H.step(150);H.inp.y=0;return Math.hypot(P.pos.x-265,P.pos.z-152)})()"); chk(r > 7, f"he can walk out of it ({r:.0f} m on)")
    if film: strip(T, '/home/claude/shots/w_crater.jpg', 3)
    # 2 trees, each in its own way
    for k in ('pine', 'leaf', 'giant'):
        t = E("""k=>{const G=T.trees.filter(t=>t.k===k&&!t.gone&&T.near(t.x,t.z,9).length<4).sort((a,b)=>Math.abs(a.s-1)-Math.abs(b.s-1))[0];window.TR=G;H.spot(G.x-6,G.z-3,1.2,k==='giant'?24:15);H.view.a=2.6;H.view.h=k==='giant'?7:4;H.view.th=k==='giant'?8:4;H.step(20);return [G.x,G.z]}""", k)
        T = [shot(E)]; n = E("(()=>{let n=0;const d={x:1,y:0,z:0};while(!TR.gone&&n<40){n++;W.fell.strike(TR,.3,new TR.V(1,0,0))}return n})()") if False else E("(()=>{let n=0;const V=P.pos.constructor;while(!TR.gone&&n<40){n++;W.fell.strike(TR,.3,new V(.8,0,.6))}return n})()")
        for s in (4, 20, 20, 15, 12, 10, 12, 40) if k != 'giant' else (30, 40, 30, 25, 20, 15, 12, 60): E(f"H.step({s})"); T.append(shot(E))
        [E("H.step(40)") for _ in range(6)]; r = E("(()=>{const F=W.fell.down.find(f=>f.t===TR);return {rest:F?.rest,th:F?.th,logs:F?.logs.length,top:TR.col.top-TR.y}})()"); chk(r['rest'] and r['th'] > 1 and r['logs'] > 1, f"{k}: {n} punches, lies at {r['th'] * 57.3:.0f} deg, {r['logs']} pieces of cover, stump {r['top']:.1f} m")
        if film: strip(T, f'/home/claude/shots/w_{k}.jpg', 3)
    # 3 a wood under the Almighty; 4 heal
    n0 = E("W.fell.down.length"); r = E("(()=>{const G=T.trees.filter(t=>t.k==='pine'&&!t.gone&&T.near(t.x,t.z,12).length>4)[0];H.spot(G.x-3,G.z,1.5,14);const V=P.pos.constructor;S.damage.blast(new V(G.x-3,gnd(G.x,G.z)+1,G.z),14,1);H.step(40);return 0})()"); [E("H.step(40)") for _ in range(6)]; r = E("W.fell.down.length"); chk(r - n0 >= 2 or r >= 7, f"the Almighty in a wood: {r - n0} more down")
    r = E("H.spot(340,300,0)")
    E("W.fell.down.forEach(f=>f.age=99);W.scars.pool.forEach(s=>s.on&&(s.on.age=99));H.step(40)")
    for _ in range(6): E("H.step(40)")
    r = E("(()=>{return [W.fell.down.length,W.scars.pool.filter(s=>s.on).length,S.damage.count]})()"); chk(r[0] == 0 and r[1] == 0, f"gone away for half a minute: the island has healed {r}")
    chk(E("VZN.SAFE.list?.length||0") == 0 and not errs, f"no errors {errs[:2]} {E('JSON.stringify(VZN.SAFE.list?.slice?.(0,2)||[])')[:400]}")
print('RESULT', 'PASS' if ok else 'FAIL')
