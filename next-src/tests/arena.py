# THE BIG RING (0.111): who comes, every power on somebody, flight, the edge, the next man, the phone's panel.   python3 next-src/tests/arena.py   (server on :8765)
import os, sys
from _studio import studio
bad = []; SH = os.environ.get('VZ_SHOTS', '/tmp')
def ok(n, v, note=''): print(('ok  ' if v else 'FAIL'), n.ljust(9), note, flush=True); v or bad.append(n)
from playwright.sync_api import sync_playwright
def page(p, q, **k):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(**k); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?ring&tod=day&' + q); pg.wait_for_function('window.VZN&&VZN.ready', timeout=150000); pg.wait_for_timeout(500)
    pg.evaluate("""(()=>{const e=VZN.engine,S=VZN.scene,I=S.input,o=I.poll;e.stopRenderLoop();e.getDeltaTime=()=>1000/60;window.P=S.player;window.A=S.arena;window.K={};I.poll=function(d){o.call(I,d);for(const k in K){if(k==='mx')I.move.x=K.mx;else if(k==='my')I.move.y=K.my;else I[k]=K[k]}for(const k of ['magic','pulse','melee','roll','jump'])if(k in K)delete K[k]};
      const g=e._gl;window.DRAW=false;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=g[k].bind(g);g[k]=(...a)=>{if(DRAW)f(...a)}}
      window.ST=n=>{for(let i=0;i<n;i++)S.render()};window.near=()=>A.team.map(f=>+Math.hypot(f.root.position.x-P.pos.x,f.root.position.z-P.pos.z).toFixed(1))})()""")
    return b, pg, pg.evaluate, errs
with sync_playwright() as p:
    b, pg, E, errs = page(p, 'who=fists&men=2', viewport={'width': 480, 'height': 270})
    E("ST(60)"); ok('WHO', E("A.team.length") == 2 and E("A.team.every(f=>f.hp===380)"), E("A.team.map(f=>[f.role,f.hp])"))
    E("ST(200)"); d = E("near()"); ok('COME', min(d) < 3, f'fists walk up to you: {d} m'); ok('NO GUN', E("A.team.every(f=>f.noGun)"))
    E("P.vitals.hurt=()=>{}")
    for w, n in (('DUMMIES', 4), ('GUNS', 4), ('CHOIR', 2)):
        E(f"A.change('men',{n});A.change('who','{w}')"); E("ST(150)"); r = E("A.team.map(f=>[f.role,f.mind,f.parked,isFinite(f.root.position.x)])"); ok(w, len(r) == n and all(not x[2] and x[3] for x in r), r)
    # the powers, each on a dummy four metres in front of him
    setup = "A.change('men',1);A.change('who','DUMMIES');P.pos.set(0,0,0);P.vx=P.vz=P.vy=0;P.yaw=0;P.rushE=1;K={};ST(20);var f=A.team[0];f.lane={x:0,z:4};f.off2=0;f.z=0;ST(4);window.F=f;window.H0=f.hp"
    for name, go, n in (('EMBER', "VZN.scene.magic.pick(0);K.magic=1", 90), ('THREAD', "VZN.scene.magic.pick(1);K.magic=1", 70), ('PUSH', "K.pulse=1", 60)):
        E(setup); E("window.z0=F.root.position.z"); E(go); E("window.M=0;for(let i=0;i<%d;i++){ST(1);M=Math.max(M,Math.abs(F.root.position.z-z0),F.air?9:0)}" % n); r = E("[H0-F.hp,M]"); ok(name, r[0] > 0 or r[1] > .8, [round(x, 1) for x in r])
    E(setup); E("VZN.scene.magic.pick(2);K.magic=1;ST(45)"); ok('STILL', E("!!VZN.scene.magic.fx.still")); E("ST(240)")
    E("A.set.endless=true;A.change('who','DUMMIES');P.pos.set(0,0,0);P.yaw=.6;K={my:1,roll:1,rollHeld:true};ST(150)"); r = E("[Math.hypot(P.vx,P.vz),P.rushE]"); ok('DASH', r[0] > 25 and r[1] > .99, f'held: {r[0]:.0f} m/s, endless Signal keeps the bar at {r[1]:.2f}')
    E("ST(260)"); r = E("[Math.hypot(P.pos.x,P.pos.z),P.mode]"); ok('EDGE', r[0] <= 90, r)
    E("K={};P.endRush();P.pos.set(0,30,0);P.vy=0;P.vx=P.vz=0;P.mode='walk';ST(16);K.jump=1;ST(10)"); g = E("P.mode"); E("K={roll:1,my:1};ST(60)"); ok('FLIGHT', g == 'glide' and E("P.mode") == 'fly', [g, E("P.mode"), E("+P.flight.v.toFixed(0)")])
    E("K={};P.flight.stop?.();P.pos.set(0,0,0);P.vx=P.vz=P.vy=0;P.mode='walk';A.set.endless=false;A.change('who','FISTS');ST(5);window.F=A.team[0];F.hurt(9999,'chest',true);ST(20)"); a = E("!!F.dead"); E("ST(200)"); ok('NEXT MAN', a and E("!F.dead&&F.hp>0"), 'dead, and three seconds later the next one is there')
    E("P.vitals.down=false;P.vitals.onDown();P.vitals.down=true;ST(130)"); ok('AGAIN', E("!P.vitals.down&&P.vitals.hp===P.vitals.max"), 'he goes down, he gets up')
    ok('ERRORS', not errs, errs[:3]); b.close()
    b, pg, E, errs = page(p, 'who=guns&men=1&phone&q=low', viewport={'width': 800, 'height': 360}, has_touch=True, is_mobile=True)
    pg.touchscreen.tap(60, 200); E("ST(4)"); m0 = E("A.set.men"); box = pg.locator('#ar button[data-k=men]').bounding_box(); pg.touchscreen.tap(box['x'] + 10, box['y'] + 10); ok('PANEL', E("A.set.men") != m0, f"{m0} -> {E('A.set.men')} men")
    clash = E("(()=>{const bs=[...document.querySelectorAll('#ar button')].map(b=>b.getBoundingClientRect());return [...document.querySelectorAll('.vbtn')].filter(v=>v.offsetParent!==null||getComputedStyle(v).display!=='none').map(v=>[v.className,v.getBoundingClientRect()]).filter(([,r])=>r.width&&bs.some(b=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)).map(x=>x[0])})()"); ok('CLEAR', not clash, f'no touch button under the panel {clash}')
    E("DRAW=true;ST(30)"); pg.screenshot(path=SH + '/arena_phone.png'); ok('ERRORS 2', not errs, errs[:3]); b.close()
print('ALL GOOD' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
