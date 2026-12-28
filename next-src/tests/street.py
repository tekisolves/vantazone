# STREET sandbox (next/?street): both looks draw, the switch gives everything back, he can walk, and a phone stays near its triangle limit.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':480,'height':270}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?street=now&q=low&phone'); pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000)
    r=pg.evaluate("""(async()=>{const s=VZN.scene,S=s.street,w=t=>new Promise(r=>setTimeout(r,t)),pic=()=>s.meshes.filter(m=>!m.sourceMesh&&!/^(whole|cape|blob)/.test(m.name)).map(m=>m.name+(m.material?.name||'')+m.isEnabled()).join();
      await w(2500);const a=pic(),t0=s.getActiveIndices()/3;S.look(true);await w(4000);const t1=s.getActiveIndices()/3,mid=pic();S.look(false);await w(3000);const back=pic()===a;S.look(true);S.walk(true);await w(1500);const x=S.P.pos.x;dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w'}));await w(7000);dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w'}));
      return {changed:mid!==a,back,walked:S.P.pos.x-x,t0:t0|0,t1:t1|0,safe:VZN.SAFE.count}})()""")
    print(r,errs[:2]); print('PASS' if r['changed'] and r['back'] and r['walked']>1 and r['t1']<335000 and not r['safe'] and not errs else 'FAIL'); b.close()
