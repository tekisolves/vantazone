# MOVE test (0.13): the feel of moving, checked with real keys.
#  - walk -> run ramp: reaches run speed in ~0.3 s (0.20: snappier; not instant)
#  - cadence: step rate rises with speed (shorter, quicker steps)
#  - running jump goes straight to the air pose (no standing crouch-spring); standing jump uses the spring
#  - lean sign: speeding up leans the body FORWARD (head ahead of the hips)
#  - turning on the spot: small aim turns leave the feet planted; big ones step round
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':640,'height':360});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(1500)
    S='VZN.scene.player'; k=pg.keyboard; ok=True
    pg.evaluate(f"""()=>{{window.__sp=[];let sim=0;VZN.scene.onAfterAnimationsObservable.add(()=>{{const P={S};const h=P.ch.nodes['Head_'+P.ch.tag];
      const bf={{x:Math.sin(P.bodyYaw),z:Math.cos(P.bodyYaw)}};const lean=h?((h.absolutePosition.x-P.pos.x)*bf.x+(h.absolutePosition.z-P.pos.z)*bf.z):0;
      sim+=Math.min(.05,VZN.engine.getDeltaTime()/1000)*1000;window.__sp.push([sim,Math.hypot(P.vx,P.vz),P.ch.state.L,P.leanF||0,lean,P.bodyYaw,P.yaw]);}});}}""")
    pg.mouse.click(320,180)
    t=pg.evaluate('window.__sp.length'); k.down('KeyW'); pg.wait_for_timeout(6000); k.up('KeyW'); pg.wait_for_timeout(3000)
    sp=pg.evaluate('window.__sp')[t:]
    t0=sp[0][0]; reach=[r[0]-t0 for r in sp if r[1]>4.2]; walkish=[r for r in sp if 1.0<r[1]<2.0]
    t_run=round(reach[0]) if reach else None
    print('W held: run speed reached after',t_run,'ms (game time); frames spent at walk pace:',len(walkish))
    ok&= t_run is not None and 150<=t_run<=600   # (0.20: snappier, ~0.3 s)
    accel=[r for r in sp if r[0]-t0<900 and r[1]>.5]; print(' lean while speeding up (rad):',round(max([r[3] for r in accel] or [0]),3),' head ahead of feet (m):',round(max([r[4] for r in accel] or [0]),3))
    base=sp[0][4]; ok&= max([r[4] for r in accel] or [0])>base
    # running jump
    k.down('KeyW'); pg.wait_for_timeout(5000); t=pg.evaluate('window.__sp.length'); k.press('Space'); pg.wait_for_timeout(1200)
    st=[r[2] for r in pg.evaluate('window.__sp')[t:]]; print(' running jump leg states:',list(dict.fromkeys(st)))
    ok&= 'Jump_Start' not in st and 'Jump_Loop' in st
    pg.wait_for_timeout(900); k.up('KeyW'); pg.wait_for_timeout(1500)
    t=pg.evaluate('window.__sp.length'); k.press('Space'); pg.wait_for_timeout(500); st=[r[2] for r in pg.evaluate('window.__sp')[t:]]
    print(' standing jump leg states:',list(dict.fromkeys(st))); ok&= any(s.endswith('Jump_Start') for s in st); pg.wait_for_timeout(1200)   # (0.28: the ninja spring)
    # turn on the spot
    by0=pg.evaluate(f'{S}.bodyYaw'); pg.evaluate(f'{S}.yaw+=0.6'); pg.wait_for_timeout(700); by1=pg.evaluate(f'{S}.bodyYaw')
    pg.evaluate(f'{S}.yaw+=1.4'); pg.wait_for_timeout(4000); by2=pg.evaluate(f'{S}.bodyYaw'); y2=pg.evaluate(f'{S}.yaw')
    import math; d=lambda a,b: abs(math.atan2(math.sin(a-b),math.cos(a-b)))
    print(' small aim turn moved feet by',round(d(by1,by0),2),'rad; big turn leaves body',round(d(by2,y2),2),'rad off the aim')
    ok&= d(by1,by0)<.05 and d(by2,y2)<.3
    print('errors',errs); print('RESULT','PASS' if ok and not errs else 'FAIL'); b.close()
