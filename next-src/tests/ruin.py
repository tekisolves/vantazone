# 0.89 buildings come apart by what holds them up. python3 tests/ruin.py [film] [phone]
import sys, json; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from _studio import studio, shot, strip
film = 'film' in sys.argv; q = 'low&phone' if 'phone' in sys.argv else 'mid'; ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with studio(560, 315, world=True, q=q) as (E, pg, errs):
    if not film: E("VZN.engine.setHardwareScalingLevel(5);0"); shot = lambda E: None
    E("window.P=VZN.scene.player;window.S=VZN.scene;window.W=S.wreck;window.R=W.ruin;window.gnd=S.worldGround;window.V=P.pos.constructor;P.vitals.hurt=()=>{};for(const m of S.meshes)m.layerMask=0x0FFFFFFF;0")
    r = E("(()=>{const t=performance.now();R.finish();return [performance.now()-t,Object.entries(R.models).map(([k,m])=>k+' '+m.G.n.join('x')+' cells, '+m.geo.reduce((n,g)=>n+g[0].indices.length/3,0)+' tris (was '+m.src.reduce((n,g)=>n+g.getTotalIndices()/3,0)+')')]})()"); print('    cut up in', round(r[0]), 'ms', r[1])
    # a building with room in front of it
    E("(()=>{const B=S.town.bld.filter(b=>/Medium/.test(b.nm))[3];window.B=B;const c=B.col,cx=(c.x0+c.x1)/2,cz=(c.z0+c.z1)/2,t=S.town,dx=t.CX-cx,dz=t.CZ-cz;const ax=Math.abs(dx)<Math.abs(dz)&&Math.abs(dx)>14||Math.abs(dz)<14;window.F=ax?new V(Math.sign(dx),0,0):new V(0,0,Math.sign(dz));window.C=new V(cx,0,cz);window.half=ax?(c.x1-c.x0)/2:(c.z1-c.z0)/2;const p=C.add(F.scale(half+9));P.pos.set(p.x,gnd(p.x,p.z),p.z);P.yaw=P.bodyYaw=Math.atan2(-F.x,-F.z);H.view.off=true;const sd=new V(F.z,0,-F.x),e=C.add(F.scale(half+21)).add(sd.scale(11)),g=C.add(F.scale(half));S.onBeforeRenderObservable.add(()=>{const c=S.activeCamera;c.position.set(e.x,P.pos.y+4,e.z);c.setTarget(new V(g.x,P.pos.y+9,g.z))});H.step(20)})()")
    T = [shot(E)]; n0 = E("S.getActiveMeshes().length")
    # 1 one hard blow opens the wall, the building stands
    E("window.face=(u,y)=>{const s=new V(F.z,0,-F.x),c=C.add(F.scale(half));return new V(c.x+s.x*u,P.pos.y+y,c.z+s.z*u)};0")
    E("S.damage.hit(face(-3,2),null,1,F.scale(-1));H.step(4)"); T.append(shot(E)); E("H.step(40)"); T.append(shot(E))
    r = E("({awake:!!B.R,gone:Array.from(B.st).filter(v=>v).length,stand:Array.from(B.st).filter(v=>!v).length,busy:B.busy})"); chk(r['awake'] and 1 <= r['gone'] <= 4 and r['stand'] > r['gone'] * 4, f"one full blow opens the wall ({r['gone']} cell(s) gone, {r['stand']} stand)")
    chk(E("S.town.bld.filter(b=>b.R).length") == 1, 'only the one that was hit is swapped')
    # 2 take its foot away
    n = E("(()=>{let n=0;while(!B.block&&n<16){n++;S.damage.hit(face((n%5-2)*2.6,1.8+(n>8?1:0)),null,1,F.scale(-1));H.step(5)}return n})()"); T.append(shot(E))
    chk(E("!!B.block"), f"its foot goes after {n} more blows: it holds its breath")
    for s in ((16, 14, 12, 12, 12, 16, 20, 60) if film else (40, 40, 40, 40)): E(f"H.step({s})"); T.append(shot(E))
    for _ in range(10): E("H.step(30)")
    T.append(shot(E)); r = E("({busy:B.busy,stand:Array.from(B.st).filter(v=>!v).length,lie:Array.from(B.st).filter(v=>v===2).length,N:B.st.length,cols:B.cols.length,top:Math.max(...B.cols.map(c=>c.top))-P.pos.y})"); print('   ', r)
    chk(not r['busy'] and r['stand'] < r['N'] * .45, f"it came down ({r['stand']} of {r['N']} cells still stand)"); chk(r['lie'] >= 2 and r['cols'] > 1, f"and lies there: {r['lie']} big pieces, {r['cols']} things to hide behind")
    chk(E("B.body.filter(o=>B.st[o.i]===2&&o.p.y>B.G.s[1]*2.6).length")==0, 'nothing is left hanging in the air')
    if film: strip(T, '/home/claude/shots/ruin.jpg', 4)
    # 3 a boost goes through a wall
    r = E("(()=>{const b=S.town.bld.find(b=>!b.R&&/Large/.test(b.nm));const c=b.col;P.pos.set(c.x0-8,gnd(c.x0-8,(c.z0+c.z1)/2)+3,(c.z0+c.z1)/2);const n=W.ramWall(c,new V(c.x0,P.pos.y,(c.z0+c.z1)/2),new V(1,0,0),78);return [n,Array.from(b.st||[]).filter(v=>v).length]})()"); chk(r[0], f"a full boost goes through a wall ({r[1]} cells)")
    # 4 healed when he's gone
    E("P.pos.set(250,gnd(250,480),480);0"); E("B.age=99;S.town.bld.forEach(b=>b.age=99);H.step(40)"); [E("H.step(40)") for _ in range(4)]; r = E("[S.town.bld.filter(b=>b.R).length,B.insts[0].isEnabled(),S.town.bld.every(b=>VZN.scene.player.ww.world.cols.includes(b.col))]"); chk(r[0] == 0 and r[1] and r[2], f"gone away: the town stands again {r}")
    chk(not errs and not E("VZN.SAFE.list?.length||0"), f"no errors {errs[:2]} {E('JSON.stringify(VZN.SAFE.list?.slice?.(0,2)||[])')[:500]}")
print('RESULT', 'PASS' if ok else 'FAIL')
