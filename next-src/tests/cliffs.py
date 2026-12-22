# 0.90 mountains break, boulders roll, a full blow goes on. python3 tests/cliffs.py [film] [phone]
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from _studio import studio, shot, strip
film = 'film' in sys.argv; q = 'low&phone' if 'phone' in sys.argv else 'mid'; ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with studio(480, 270, world=True, q=q) as (E, pg, errs):
    if not film: E("VZN.engine.setHardwareScalingLevel(5);0"); shot = lambda E: None
    E("window.P=VZN.scene.player;window.S=VZN.scene;window.W=S.wreck;window.gnd=S.worldGround;window.V=P.pos.constructor;window.hurtN=0;P.vitals.hurt=()=>{hurtN++};for(const m of S.meshes)m.layerMask=0x0FFFFFFF;0")
    E("H.spot=(x,z,yaw,d=7)=>{P.flight.leave?.();P.mode='walk';P.pos.set(x,gnd(x,z),z);P.vx=P.vz=P.vy=0;P.yaw=P.bodyYaw=yaw;P.pitch=-.05;H.view.off=false;H.view.a=.9;H.view.d=d;H.view.h=8;H.view.th=0;H.step(4)};0")
    # a real slope: the steepest bit of mountain that isn't a wall
    s = E("""(()=>{window.hide=()=>0;let b=null;for(let x=-460;x<460;x+=6)for(let z=-460;z<460;z+=6){const y=gnd(x,z);if(y<22||y>75)continue;const gx=gnd(x+5,z)-gnd(x-5,z),gz=gnd(x,z+5)-gnd(x,z-5),l=Math.hypot(gx,gz)/10;if(l<.45||l>.8)continue;const dx=-gx/10/l,dz=-gz/10/l,run=y-gnd(x+dx*40,z+dz*40);if(run<14||run>60||gnd(x+dx*90,z+dz*90)<3||gnd(x+dx*60,z+dz*60)<3)continue;if(!b||run>b.run)b={x,z,y,l,dx,dz,run}}window.SP=b;return b})()"""); print(s)
    E("H.spot(SP.x+SP.dx*13-SP.dz*15,SP.z+SP.dz*13+SP.dx*15,Math.atan2(-SP.dx,-SP.dz),30);H.view.a=3.5;H.view.h=10;H.view.d=24;H.step(10);0")
    # 1 a small blow only chips
    a = E("gnd(SP.x,SP.z)"); E("S.damage.ground({x:SP.x,y:gnd(SP.x,SP.z),z:SP.z},.4);H.step(4);0"); chk(abs(E("gnd(SP.x,SP.z)") - a) < .05 and E("W.cliffs.all.length") == 0, "a small blow only chips the mountain")
    # 2 a full one takes the shelf
    T = [shot(E)]; E("S.damage.ground(new V(SP.x,gnd(SP.x,SP.z),SP.z),1);H.step(12);0"); n = E("W.cliffs.all.length"); b = E("gnd(SP.x,SP.z)"); chk(a - b > 1.5 and n >= 3, f"a full blow bites {a - b:.1f} m out of it; {n} boulders come down")
    T.append(shot(E))
    for k in (6, 12, 16, 20, 24, 40): E(f"H.step({k});0"); T.append(shot(E))
    for _ in range(14): E("H.step(40);0")
    T.append(shot(E))
    r = E("(()=>{const A=W.cliffs.all;return {n:A.length,rest:A.filter(b=>b.rest).length,run:Math.max(...A.map(b=>Math.hypot(b.p.x-SP.x,b.p.z-SP.z))),drop:Math.max(...A.map(b=>SP.y-b.p.y)),gap:Math.max(...A.map(b=>Math.abs(b.p.y-gnd(b.p.x,b.p.z))/b.r)),bad:A.some(b=>!isFinite(b.p.x+b.p.y))}})()"); print(r)
    chk(r['n'] and r['rest'] == r['n'] and r['drop'] > 6 and r['gap'] < 1.2 and not r['bad'], f"they rolled {r['run']:.0f} m, {r['drop']:.0f} m down, and lie on the ground as cover")
    if film: strip(T, '/home/claude/shots/c_shear.jpg', 3)
    hit = E("(()=>{const b=W.cliffs.all.find(b=>b.rest),f=new V(b.p.x+b.r+4,b.p.y+.2,b.p.z);const h=W.trunk?W.trunk(f,new V(-1,0,0),20):null;return h?h.d:null})()"); print('   ray', hit)
    # 3 the furrow through a wood
    n0 = E("W.fell.down.length"); E("(()=>{const G=S.nature.trees.filter(t=>t.k==='pine'&&!t.gone&&S.nature.near(t.x,t.z,12).length>4&&gnd(t.x,t.z)<12)[0];window.G=G;H.spot(G.x-7,G.z,1.57,16);H.view.a=2.4;H.view.h=7;H.step(4);return 0})()"); T = [shot(E)]
    E("W.carve(P.pos,new V(1,0,0),21,.9);0")
    for k in (4, 8, 8, 10, 14, 20, 30, 40): E(f"H.step({k});0"); T.append(shot(E))
    c = E("W.fell.down.length"); d = E("W.scars.pool.filter(s=>s.on).length"); chk(c - n0 >= 1 and d >= 2, f"a full blow carves on: {c - n0} trees down, {d} bites in the ground")
    if film: strip(T, '/home/claude/shots/c_carve.jpg', 3)
    # 4 boost into the mountainside
    E("W.scars.pool.forEach(s=>s.on&&(s.on.age=99));W.cliffs.all.forEach(b=>b.age=99);H.spot(340,300,0);for(let i=0;i<6;i++)H.step(40);0")
    r = E("[W.cliffs.all.length,W.scars.pool.filter(s=>s.on).length]"); chk(r == [0, 0], f"gone away: healed {r}")
    r = E("(()=>{H.spot(SP.x+SP.dx*46,SP.z+SP.dz*46,Math.atan2(-SP.dx,-SP.dz),20);P.pos.y=SP.y+2;let n=0;const o=S.damage.ground;P.mode='fly';P.flight.on=true;P.flight.fly=true;return 0})()")
    chk(E("VZN.SAFE.list?.length||0") == 0 and not errs, f"no errors {errs[:2]} {E('JSON.stringify(VZN.SAFE.list?.slice?.(0,2)||[])')[:400]}")
print('RESULT', 'PASS' if ok else 'FAIL')
