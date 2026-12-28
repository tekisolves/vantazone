# DO HER FEATHERS AND HER FIRE SAY WHAT SHE FEELS? Cross: up, the crest before the back, the back before the tail. Hunting: flat. Content: soft.
# Fire: burns from the heart outwards, the streamers keep their length and never go wild (also on a slow phone), and when it is out nothing is drawn.     sh next-src/tests/run.sh skree_mood
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'net::' not in m.text else None)
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?skree&nowarm&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
    r = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show,B=G.body,H=B.hackles,F=G.fire,g=VZN.engine._gl;S.manual=true;const real={};for(const k of ['drawElements','drawArrays']){real[k]=g[k];g[k]=()=>{}}let dt=1/60;VZN.engine.getDeltaTime=()=>dt*1000;S.onBeforeRenderObservable.add(()=>G.frame(dt));
      const o={hackles:H.all.length,bad:0,most:0,stretch:0},mean=k=>{const a=H.all.filter(q=>q.kind===k);return a.reduce((s,q)=>s+q.a,0)/a.length},run=(s,f)=>{for(let i=0;i<s/dt;i++){S.render();for(const q of H.all){if(!Number.isFinite(q.a))o.bad++;o.most=Math.max(o.most,Math.abs(q.a))}if(F.streamers.isEnabled())for(const R of F.ropes)for(let k=1;k<R.length;k++){const l=R[k].p.subtract(R[k-1].p).length();if(!Number.isFinite(l))o.bad++;o.stretch=Math.max(o.stretch,l)}f&&f(i*dt)}};
      G.press('stand');run(3);o.calm=[mean('crown'),mean('nape'),mean('ridge')];o.offAtRest=!F.mesh.isEnabled()&&!F.streamers.isEnabled();
      const at={};G.press('annoyed');run(3,t=>{for(const k of ['crown','ridge','tuft'])if(at[k]===undefined&&mean(k)>18)at[k]=t});o.order=at;o.cross=[mean('crown'),mean('nape'),mean('ridge')];G.press('stand');run(4);o.down=mean('nape');
      G.life.start&&G.press('stay');G.life.will.stop();B.go('prowl');run(3);o.flat=mean('nape');B.go('lie');run(4);o.soft=mean('side');
      G.press('soar');document.getElementById('sk-power').click();run(5);o.burn=G.power;o.on=F.mesh.isEnabled()&&F.streamers.isEnabled();dt=1/18;for(const m of ['dive','speed','strike','roar'])G.press(m),run(8);dt=1/60;document.getElementById('sk-power').click();G.press('stand');run(8);o.offAgain=!F.mesh.isEnabled()&&!F.streamers.isEnabled();
      return JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='number'?+v.toFixed(3):v))}""")
    print(r); a = r['order']; ok = not errs and not r['bad'] and r['hackles'] > 30 and r['most'] < 95 and r['stretch'] < 1.05 and r['offAtRest'] and r['offAgain'] and r['on'] and r['burn'] > .95 and a.get('crown', 9) < a.get('ridge', 9) < a.get('tuft', 9) < 1.6 and min(r['cross']) > 40 and r['down'] < 8 and r['flat'] < r['calm'][1] and r['soft'] > 18
    print(errs[:3]); print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
