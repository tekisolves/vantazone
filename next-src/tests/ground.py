# 0.115 the ground: the path is a path (brown on it, green beside it, with a sharp edge between), and the grass you walk into costs no hitch.
from playwright.sync_api import sync_playwright
ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for q in ('q=low&phone', 'q=mid'):
        g = b.new_page(viewport={'width': 400, 'height': 400}); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300])); E = g.evaluate
        g.goto('http://localhost:8765/next/index.html?explore&gun=pistol&tod=day&' + q); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000)
        # straight down on the south road (it runs through tile 143,113), everything but the ground hidden
        r = E("""(()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,P=S.player,V=P.pos.constructor;P.pos.set(386,S.worldGround(386,305),305);for(let i=0;i<4;i++)S.render();
          S.meshes.forEach(m=>{if(!m.name.startsWith('land_'))m.setEnabled(false)});const hook=S.onBeforeCameraRenderObservable.add(c=>{});const c=S.activeCamera;c.position.set(386,S.worldGround(386,305)+26,305);c.setTarget(new V(386,0,305.01));
          const cv=document.createElement('canvas');cv.width=cv.height=100;const x=cv.getContext('2d',{willReadFrequently:true});S.onBeforeRenderObservable.clear();S.render();S.render();x.drawImage(VZN.engine.getRenderingCanvas(),0,0,100,100);const d=x.getImageData(0,50,100,1).data,o=[];for(let i=0;i<100;i++)o.push(d[i*4]-d[i*4+1]);return o})()""")
        brown = sum(v > 6 for v in r); green = sum(v < -10 for v in r); jump = max(abs(a - c) for a, c in zip(r, r[3:]))
        chk(brown > 8 and green > 30, f'{q}: across the road {brown}% is earth, {green}% is grass'); chk(jump > 18, f'{q}: the edge is an edge, not a fade ({jump} in 3 pixels)')
        chk(not errs, f'{q}: no errors {errs[:2]}'); g.close()
    g = b.new_page(viewport={'width': 200, 'height': 100}); g.goto('http://localhost:8765/next/index.html?explore&gun=pistol&tod=day&q=low&phone'); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000)
    ms = g.evaluate("(()=>{VZN.engine.stopRenderLoop();const G=VZN.scene.grass,p=VZN.scene.player.pos.clone();G.again();p.x=250;p.z=140;G.update(p);let w=0,n=0;for(let i=1;i<9;i++){p.x+=6.2;const t=performance.now();G.update(p);w=Math.max(w,performance.now()-t);n=G.count}return [w,n]})()")
    chk(ms[0] < 8, f'phone: laying {ms[1]} tufts as you walk takes {ms[0]:.1f} ms at worst'); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
