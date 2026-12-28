# 0.117 the lights glow: one draw for all of them, bright at night, a whisper at noon, and a house that falls takes its lights with it.
from playwright.sync_api import sync_playwright
ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); seen = {}
    for tod in ('night', 'day'):
        g = b.new_page(viewport={'width': 320, 'height': 160}); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300])); E = g.evaluate
        g.goto(f'http://localhost:8765/next/index.html?explore&gun=pistol&q=low&phone&tod={tod}'); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000)
        E("VZN.engine.stopRenderLoop();window.S=VZN.scene;window.P=S.player;P.pos.set(384,S.worldGround(384,128),128);P.yaw=1.2;for(let i=0;i<6;i++)S.render();0"); g.wait_for_timeout(1500)
        seen[tod] = E("""(()=>{const c=document.createElement('canvas');c.width=320;c.height=160;const x=c.getContext('2d',{willReadFrequently:true}),grab=()=>{S.render();x.drawImage(VZN.engine.getRenderingCanvas(),0,0,320,160);return x.getImageData(0,0,320,160).data};const h=S.halos.mesh,A=grab();h.setEnabled(false);const B=grab();h.setEnabled(true);let n=0;for(let i=0;i<A.length;i++)n+=Math.max(0,A[i]-B[i]-3);return n/(320*160)})()""")
        if tod == 'night':
            n = E("S.halos.count"); chk(n > 60, f'{n} lights on the island, one draw')
            r = E("""(()=>{const b=S.town.bld.find(b=>{const A=S.halos.mesh.getVerticesData('at');for(let i=0;i<A.length;i+=4)if(A[i]>b.col.x0-1.6&&A[i]<b.col.x1+1.6&&A[i+2]>b.col.z0-1.6&&A[i+2]<b.col.z1+1.6)return true});const on=()=>{const A=S.halos.mesh.getVerticesData('at');let n=0;for(let i=0;i<A.length;i+=16)if(A[i+3]>0)n++;return n};const a=on();S.life.under(b.col,true);const c=on();S.life.under(b.col,false);return [a,c,on()]})()""")
            chk(r[1] < r[0] and r[2] == r[0], f'a house falls: {r[0]} lights, then {r[1]}, and {r[2]} when it stands again')
        chk(not errs, f'{tod}: no errors {errs[:2]}'); g.close()
    chk(seen['night'] > .5, f"at night they add {seen['night']:.2f} of light to the picture"); chk(seen['day'] < seen['night'] * .6, f"at noon only {seen['day']:.2f}"); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
