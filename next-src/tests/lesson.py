# the first two minutes: every step of src/lesson.js can be done, in order, by playing (python3 tests/lesson.py, with the site served on :8765)
from playwright.sync_api import sync_playwright
import sys,time
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':320,'height':180}); err=[]; pg.on('pageerror',lambda e:err.append(str(e)[:300]))
    pg.goto('http://localhost:8765/next/index.html?street&walk&lesson&q=low&phone'); pg.wait_for_function('window.VZN&&VZN.ready&&VZN.scene.lesson',timeout=240000)
    pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const I=VZN.scene.street.input,P=VZN.scene.player,o=I.poll;window.F={};window.LOOK=0;
      I.poll=function(dt){o.call(I,dt);if(VZN.scene.street.S.run)return;for(const k of ['jump','sprint'])I[k]=!!F[k];I.move.x=0;I.move.y=F.fwd||0;I.mag=F.fwd||0};const c=I.consumeLook;I.consumeLook=()=>{const d=c();d.dx+=LOOK;return d}}""")
    def frames(n,js='0'): 
        pg.evaluate("async([n,js])=>{const f=new Function(js);for(let i=0;i<n;i++){f();await new Promise(r=>requestAnimationFrame(()=>{VZN.engine.beginFrame();VZN.scene.render();VZN.engine.endFrame();r()}))}}",[n,js])
    def at(): return pg.evaluate("[VZN.scene.lesson.n,VZN.scene.player.mode,VZN.scene.player.pos.x|0,JSON.stringify(VZN.scene.lesson.m)]")
    t=time.time(); ok=True
    def until(k,js,most):
        global ok
        for i in range(most):
            frames(12,js)
            if at()[0]>k: print('step',k,'done',at(),round(time.time()-t)); return True
        print('step',k,'NOT DONE',at()); ok=False; return False
    until(0,'LOOK=.05',30); frames(1,'LOOK=0;VZN.scene.player.yaw=Math.PI/2')
    until(1,'F.fwd=1',30); until(2,'F.fwd=1;F.sprint=1',30); until(3,'F.fwd=1;F.sprint=0;F.jump=!F.jump',30); frames(1,'F.jump=0;F.fwd=0')
    pg.evaluate("VZN.scene.street.run(true)"); until(4,'0',80)
    # the last one: stand him next to a hidden spark
    pg.evaluate("()=>{const s=VZN.scene.street;s.S.run=null;s.S.walk=true;const q=s.sparks.find(x=>!x.got);if(q){s.P.mode='walk';s.P.swing.on=null;s.P.pos.set(q.p.x,q.p.y-.9,q.p.z)}}"); until(5,'0',20)
    pg.set_viewport_size({'width':960,'height':540}); pg.evaluate('VZN.engine.resize()'); frames(3); pg.screenshot(path='/tmp/lesson.png'); print('errors',err); print('PASS' if ok and not err else 'FAIL'); b.close()
