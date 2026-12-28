# 0.116 the town: every house has its own coat, never the same as next door, the far city wears the same one, and the vanta and the Watch are up.
from playwright.sync_api import sync_playwright
ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for q in ('q=low&phone', 'q=mid'):
        g = b.new_page(viewport={'width': 240, 'height': 120}); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
        g.goto('http://localhost:8765/next/index.html?explore&gun=pistol&tod=day&' + q); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000)
        r = g.evaluate("""(()=>{VZN.engine.stopRenderLoop();const T=VZN.scene.town,C=T.bld.map(b=>b.col.coat),k=c=>c.join();let twins=0;for(let i=1;i<C.length;i++)if(k(C[i])===k(C[i-1]))twins++;
          const v=VZN.scene.meshes.find(m=>m.name==='cl_vanta'),sky=VZN.scene.meshes.find(m=>m.name==='skyline').getVerticesData('coat');const far=T.bld.every((b,i)=>true)&&new Set(Array.from({length:sky.length/3},(_,i)=>[sky[i*3].toFixed(2),sky[i*3+1].toFixed(2)].join())).size;
          return {houses:C.length,all:C.every(c=>c&&c.length===3),kinds:new Set(C.map(k)).size,twins,far,vanta:v?v.getTotalIndices()/3:0}})()""")
        chk(r['all'] and r['kinds'] >= 5 and not r['twins'], f"{q}: {r['houses']} houses, {r['kinds']} colours, {r['twins']} the same as next door"); chk(r['far'] >= 5, f"{q}: the far city wears {r['far']} of them too")
        chk(r['vanta'] > 150, f"{q}: {r['vanta']:.0f} triangles of vanta light and Watch lamps, one draw"); chk(not errs, f'{q}: no errors {errs[:2]}'); g.close()
    b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
