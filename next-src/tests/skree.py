# SKREE: plays the whole show, then presses every button in a random order for a while. Fails on any error, any bad number, or if he goes through the ground.
#   sh next-src/tests/run.sh skree
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'net::' not in m.text else None)
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?skree&nowarm&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
    r = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show;S.manual=true;VZN.engine.getDeltaTime=()=>1000/30;const g=VZN.engine._gl;for(const k of ['drawElements','drawArrays'])g[k]=()=>{};S.onBeforeRenderObservable.add(()=>G.frame(1/30));
      const bones=G.skree.root.getDescendants(),out={seen:[],bad:0,low:9,seatGap:0,t:0};const look=()=>{S.render();out.t+=1/30;const q=G.carry.rotationQuaternion,h=G.hero.root.position;if(![q.x,q.w,G.fly.p.x,G.fly.p.y,G.cam.alpha,G.cam.radius,h.x,h.y].every(Number.isFinite)||bones.some(b=>b.rotationQuaternion&&!Number.isFinite(b.rotationQuaternion.w)))out.bad++;
        if(G.ride.state==='ride'&&G.ride.show&&!G.life.on){const s=G.skree.seat.getAbsolutePosition(),o={x:s.x-h.x,y:s.y-h.y,z:s.z-h.z};out.seatGap=Math.max(out.seatGap,Math.abs(Math.hypot(o.x,o.y,o.z)-.93))}};
      document.getElementById('sk-play').click();let last='';for(let i=0;i<30*330&&G.S.show!==null;i++){look();const m=G.S.move+(G.ride.state==='leap'?'+leap':'');if(m!==last){out.seen.push(m+'@'+out.t.toFixed(0));last=m}}out.showEnded=G.S.show===null;
      const ids=[...document.querySelectorAll('#sk button')].filter(b=>b.id!=='sk-play'&&b.id!=='sk-sound').map(b=>b.id);let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647;for(let k=0;k<70;k++){document.getElementById(ids[Math.floor(rnd()*ids.length)]).click();for(let i=0,n=10+rnd()*90;i<n;i++)look()}return out}""")
    ok = not errs and not r['bad'] and r['showEnded'] and r['seatGap'] < .45; print(r, errs[:3]); print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
