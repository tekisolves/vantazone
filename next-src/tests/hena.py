# HENA: plays the whole show, then presses every button in a random order for a while. Fails on any error, any bad number, if a joint of her spine folds,
# if she sinks out of her clouds, or if the phone version costs more than the art bible allows (150k triangles, 60 draws).
#   sh next-src/tests/run.sh hena
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'net::' not in m.text else None)
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?hena&nowarm&q=low&phone'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000); pg.evaluate('VZN.scene.show.ready')
    r = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show;S.manual=true;const g=VZN.engine._gl,out={seen:[],bad:0,bend:0,low:99,tris:{},draws:{},company:!!G.skree&&!!G.hero,t:0};let T=0,D=0;for(const k of ['drawElements','drawArrays','drawElementsInstanced'])g[k]=(m,a,b,c,n)=>{D++;T+=k==='drawArrays'?b/3:a/3*(k==='drawElementsInstanced'?n:1)};
      const sp=G.hena.spine;let f=0;const look=()=>{G.frame(1/30);out.t+=1/30;if(f++%15===0){T=D=0;S.render();const m=G.S.move;out.tris[m]=Math.max(out.tris[m]||0,Math.round(T));out.draws[m]=Math.max(out.draws[m]||0,D)}
        for(let q=0;q<sp.n;q++){const a=sp.P[q];if(!Number.isFinite(a.x+a.y+a.z))out.bad++;if(q>1){const u=sp.p[q].subtract(sp.p[q-1]).normalize(),v=sp.p[q-1].subtract(sp.p[q-2]).normalize();out.bend=Math.max(out.bend,Math.acos(Math.min(1,u.x*v.x+u.y*v.y+u.z*v.z))*57.3)}}
        if(![G.cam.alpha,G.cam.radius,G.cam.target.x,G.hena.power].every(Number.isFinite))out.bad++;out.low=Math.min(out.low,G.hena.head.p.y)};
      document.getElementById('hn-play').click();let last='';for(let i=0;i<30*260&&G.S.show!==null;i++){look();if(G.S.move!==last){out.seen.push(G.S.move+'@'+out.t.toFixed(0));last=G.S.move}}out.showEnded=G.S.show===null;
      const ids=[...document.querySelectorAll('#hn button')].filter(b=>!['hn-play','hn-sound'].includes(b.id)).map(b=>b.id);let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647;for(let k=0;k<70;k++){document.getElementById(ids[Math.floor(rnd()*ids.length)]).click();for(let i=0,n=10+rnd()*90;i<n;i++)look()}return out}""")
    ok = not errs and not r['bad'] and r['showEnded'] and r['company'] and r['bend'] < 26 and r['low'] > -30 and max(r['tris'].values()) <= 150000 and max(r['draws'].values()) <= 60; print(r, errs[:3]); print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
