# ARE HER WINGS SOFT, DOES HER ARMOUR RIDE, AND DOES SHE SLEEP? The feathers must bend both ways and never go wild, the plates must move and come back to rest,
# asleep her eyes are shut and nothing is under the grass, and she wakes by herself and when she is tapped.     sh next-src/tests/run.sh skree_sleep
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'net::' not in m.text else None)
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?skree&nowarm&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
    r = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show,L=G.life,g=VZN.engine._gl,Q=G.body.quills,A=G.skree.armour;S.manual=true;for(const k of ['drawElements','drawArrays'])g[k]=()=>{};let dt=1/60;VZN.engine.getDeltaTime=()=>dt*1000;S.onBeforeRenderObservable.add(()=>G.frame(dt));
      const o={quills:Q.all.length,bad:0,up:0,down:0,wild:0,lift:0},run=(s,f)=>{for(let i=0;i<s/dt;i++){S.render();for(const q of Q.all){const x=q.bend;if(!Number.isFinite(x))o.bad++;o.up=Math.max(o.up,x);o.down=Math.min(o.down,x)}f&&f()}};
      G.press('fly');run(8);dt=1/20;for(const m of ['speed','dive','strike'])G.press(m),run(9);dt=1/60;o.wild=Math.max(o.up,-o.down);
      A.wear('body',true);A.wear('mask',true);G.press('settle');run(16,()=>{o.lift=Math.max(o.lift,...A.how.map(h=>h.lift))});G.press('stand');run(6);o.rest=Math.max(...A.how.map(h=>Math.abs(h.lift)));
      G.press('sleep');run(36);const B=L.beast,gr=(q)=>Math.max(0,L.gait.ground(q.x,q.z)),N=n=>G.skree.root.getDescendants().find(x=>x.name===n).getAbsolutePosition(),above=n=>{const q=N(n);return q.y-gr(q)};
      o.lids=G.skree.lids;o.tail=Math.min(...['Tail3','Tail4','Tail5','Tail6'].map(above));o.beak=above('Beak');o.hips=above('Hips');o.near=B.far(L.man.p);let t=0;run(30,()=>{if(L.mode==='sleep')t+=dt});o.woke=L.mode==='follow';o.eyes=G.body.sleepy;
      G.press('sleep');run(33);L.tap({x:0,z:112});t=0;run(20,()=>{if(L.mode==='sleep')t+=dt});o.tapped=t;for(const k in o)if(typeof o[k]==='number')o[k]=+o[k].toFixed(4);return o}""")
    print(r); ok = not errs and r['quills'] == 30 and not r['bad'] and r['up'] > 15 and r['down'] < -4 and r['wild'] < 75 and r['lift'] > .004 and r['rest'] < .004 and r['lids'] > .97 and r['tail'] > .1 and r['beak'] > .1 and 1 < r['hips'] < 3.4 and r['near'] < 4.5 and r['woke'] and r['eyes'] < .1 and r['tapped'] < 14
    print(errs[:3]); print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
