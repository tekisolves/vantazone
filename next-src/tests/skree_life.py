# DOES HE LIVE ON THE GROUND? Bond, Follow and Stay, a few minutes of each. A paw that is down must not slide (walking: 4 cm a frame at most; flat out, where he covers 24 cm a frame, 13), no paw may go through the ground, the Runner's hand must reach the beak,
# Skree must keep up and come and stand guard, he must hunt, catch, miss and bring one home, play with the moths, and never land on the Runner.
#   sh next-src/tests/run.sh skree_life
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'net::' not in m.text else None)
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?skree&nowarm&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
    r = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show,L=G.life,g=VZN.engine._gl;S.manual=true;for(const k of ['drawElements','drawArrays'])g[k]=()=>{};VZN.engine.getDeltaTime=()=>1000/60;S.onBeforeRenderObservable.add(()=>G.frame(1/60));
      const out={bad:0,slide:0,low:9,hand:9,shelter:0,far:0,held:0,gift:0,miss:0,bat:0,perch:0,crush:99,seen:new Set()};let was=[],puz=0;
      const look=()=>{S.render();const fe=L.gait.feet;fe.forEach((f,i)=>{const q=f.bones[3].getAbsolutePosition().clone();if(![q.x,q.y,q.z].every(Number.isFinite))out.bad++;const down=f.u<0&&L.gait.k>.98&&!f.k&&!L.beast.jump&&L.body.now.air<.01;if(down&&was[i]?.down)out.slide=Math.max(out.slide,Math.hypot(q.x-was[i].x,q.z-was[i].z));if(down)out.low=Math.min(out.low,q.y-f.tall-Math.max(0,L.gait.ground(q.x,q.z)));was[i]={x:q.x,z:q.z,down}});out.seen.add(L.body.name)};
      G.press('walk');for(let i=0;i<240;i++)look();out.walkSlide=+out.slide.toFixed(3);was=[];G.press('run');for(let i=0;i<300;i++)look();out.runSlide=+out.slide.toFixed(3);
      was=[];G.press('bond');for(let i=0;i<60*20;i++){look();if(L.touch>.9)out.hand=Math.min(out.hand,G.rider.bone('hand_r').getAbsolutePosition().subtract(L.beak()).length())}
      for(let i=0;i<60*70;i++){look();if(L.body.name==='shelter')out.shelter++;out.far=Math.max(out.far,L.beast.far(L.man.p))}
      was=[];G.press('stay');let held=false;for(let i=0;i<60*200;i++){look();const h=L.prey&&L.prey.held;if(h&&!held)out.held++;if(h&&L.body.name==='bow'&&L.beast.far(L.man.p)<13)out.gift=1;held=!!h;if(L.body.want.tilt<0)out.miss=1;if(L.gait.feet.some(f=>f.k>.9))out.bat=1;if(L.moth&&L.moth.perch)out.perch=1;if(L.beast.jump)out.crush=Math.min(out.crush,L.man.far(L.beast.jump.to))}
      for(const k of ['slide','low','hand','far','crush'])out[k]=+out[k].toFixed(3);out.shelter=+(out.shelter/60).toFixed(1);out.seen=[...out.seen].join();return out}""")
    print(r); ok = not errs and not r['bad'] and r['walkSlide'] < .04 and r['slide'] < .13 and r['low'] > -.25 and r['hand'] < .6 and r['shelter'] > 3 and r['far'] < 60 and r['held'] and r['gift'] and r['miss'] and r['bat'] and r['perch'] and r['crush'] > 8
    print(errs[:3]); print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
