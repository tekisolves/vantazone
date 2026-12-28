# DO ALL FIVE RESCUES WORK? In each one: the Runner ends up in the saddle, he never goes under the ground, nothing he does is a jump cut, and Skree is close when he takes him.
#   sh next-src/tests/run.sh skree_rescue
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'net::' not in m.text else None)
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?skree&nowarm&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
    r = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show,g=VZN.engine._gl;S.manual=true;for(const k of ['drawElements','drawArrays'])g[k]=()=>{};VZN.engine.getDeltaTime=()=>1000/60;S.onBeforeRenderObservable.add(()=>G.frame(1/60));const out={};
      for(const m of Object.keys(G.MOVES).filter(k=>G.MOVES[k].rescue)){G.press(m);const h=G.hero.root.position;let was=h.clone(),v0=null,o={kick:0,low:99,feet:99,seat:null,gap:0};for(let i=0;i<400;i++){S.render();const t=i/60,v=h.subtract(was).scale(60);if(v0&&i>3)o.kick=Math.max(o.kick,v.subtract(v0).length());v0=v;was=h.clone();if(m!=='ledge'&&m!=='fall'&&m!=='flight'){o.low=Math.min(o.low,h.y);if(t>1&&t<4.6)o.feet=Math.min(o.feet,...G.skree.claws.map(n=>n.getAbsolutePosition().y))}
          if(G.ride.state==='ride'){if(o.seat===null)o.seat=+t.toFixed(2);const s=G.skree.seat.getAbsolutePosition().subtract(h).length();o.gap=Math.max(o.gap,Math.abs(s-.93))}}for(const k in o)if(o[k])o[k]=+o[k].toFixed(2);out[m]=o}return out}""")
    for k, v in r.items(): print(k, v)
    ok = not errs and len(r) == 5 and all(v['seat'] and v['seat'] < 6 and v['kick'] < 14 and v['gap'] < .5 and v['low'] > -1.3 and v['feet'] > -.2 for v in r.values()); print(errs[:3]); print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
