# 0.113 the leaves: every tree near you wears its coat, the clumps face the camera (they are really on screen, not culled), nothing overflows.
from playwright.sync_api import sync_playwright
ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for q in ('q=low&phone', 'q=mid'):
        g = b.new_page(viewport={'width': 480, 'height': 240}); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300])); E = g.evaluate
        g.goto('http://localhost:8765/next/index.html?explore&gun=pistol&tod=day&' + q); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000)
        E("VZN.engine.stopRenderLoop();window.P=VZN.scene.player;window.go=(x,z,y)=>{P.pos.set(x,VZN.scene.worldGround(x,z),z);P.yaw=y;for(let i=0;i<6;i++)VZN.scene.render()};0")
        for x, z, yaw, what in ((250, 141.8, -1.2, 'field'), (120, 190, -.6, 'deep woods')):
            E(f"go({x},{z},{yaw})"); g.wait_for_timeout(900); E(f"go({x},{z},{yaw})")
            r = E("(()=>{const T=VZN.scene.meshes.filter(m=>/^puff_(?!rock)/.test(m.name)&&m.thinInstanceCount>0);return [T.length,T.filter(m=>{const l=m.getVerticesData('leaf');return l&&l.some((v,i)=>i%3===2&&v>0)}).length]})()")
            chk(r[0] > 3 and r[0] == r[1], f'{q} {what}: {r[1]} of {r[0]} kinds of tree in view have leaves')
            # the same picture with the leaves shut: if they were culled, nothing would change
            d = E("""(()=>{const c=document.createElement('canvas');c.width=480;c.height=240;const x=c.getContext('2d',{willReadFrequently:true}),cv=VZN.engine.getRenderingCanvas(),grab=()=>{VZN.scene.render();x.drawImage(cv,0,0,480,240);return x.getImageData(0,0,480,240).data};
              const A=grab(),T=VZN.scene.meshes.filter(m=>/^puff_(?!rock)/.test(m.name)),K=T.map(m=>m.getVerticesData('leaf'));T.forEach(m=>m.setVerticesData('leaf',new Float32Array(m.getTotalVertices()*3),false,3));const B=grab();T.forEach((m,i)=>m.setVerticesData('leaf',K[i],false,3));
              let n=0;for(let i=0;i<A.length;i+=4)if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>40)n++;return n/(480*240)})()""")
            chk(d > .015, f'{q} {what}: the leaves draw {d * 100:.1f}% of the picture')
        chk(not errs, f'{q}: no errors {errs[:2]}'); g.close()
    b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
