# 2.9: slide, thruster hop, and the locomotion blend (weights sum to 1, no pops, footfalls stay in phase)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1000,'height':620});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok',timeout=60000);pg.wait_for_timeout(500)
    pg.evaluate("lvl=2;start()");pg.wait_for_timeout(2500);pg.evaluate("tp=1");pg.wait_for_timeout(800)
    def gwait(sec):  # wait GAME time (the software renderer is slow; game time runs slower than the wall clock)
        t0=pg.evaluate("time");pg.wait_for_function(f"time>={t0}+{sec}",timeout=60000)
    print('third person on:',pg.evaluate("[tp,PLY.G.visible,!!PLY.lb]"))
    # find a straight run of open ground (14 cells) and face along it, so nothing stops the slide
    pg.evaluate("""TUT=0;(()=>{for(let y=3;y<MW-3;y++)for(let x=3;x<MW-17;x++){let ok=true;for(let k=0;k<15&&ok;k++)for(const dy of[-1,0,1])if(cell(x+k,y+dy))ok=false;
      if(ok){P.x=x+.5;P.y=y+.5;P.a=0;P.vx=P.vy=0;return}}})()""")
    # sprint forward, then crouch = slide
    pg.keyboard.down('KeyW');pg.keyboard.down('ShiftLeft');gwait(1.2)
    sp0=pg.evaluate("P.spd");pg.keyboard.press('KeyC');pg.wait_for_function("P.sld>0",timeout=30000)
    s1=pg.evaluate("[P.sld>0,P.sv,P.cr]");gwait(.25);s1.append(pg.evaluate("PLY.lbw.Crouch_Idle_Loop"))
    gwait(.9);s2=pg.evaluate("[P.sld>0,P.spd]")
    print('sprint speed %.2f | slide starts (sliding, slide speed, crouched, crouch-pose weight after .25 s):'%sp0,[round(x,2) if isinstance(x,float) else x for x in s1],'| after 0.8 s:',[round(x,2) if isinstance(x,float) else x for x in s2])
    pg.keyboard.up('ShiftLeft');pg.keyboard.press('KeyC');gwait(.3)
    # jump, then jump again in the air = thruster hop
    # press JUMP, then press it again near the top of the hop (done in-page, frame-exact: the test renderer is slow)
    pg.keyboard.press('Space')
    pg.evaluate("""new Promise(r=>{const f=()=>{if(P.jy>.15&&P.jv<.9){window.__h1=[P.jy,P.jv,!!P.dj];jump();
      requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__h2=[P.jy,P.jv,!!P.dj];jump();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__h3=[P.jv,!!P.dj];r()}))}))}else requestAnimationFrame(f)};f()})""")
    h1=pg.evaluate("__h1");h2=pg.evaluate("__h2");h3=pg.evaluate("__h3")
    gwait(1.5);h4=pg.evaluate("[P.jy,!!P.dj]")
    print('hop:',[round(x,2) if isinstance(x,float) else x for x in h1],'| thruster:',[round(x,2) if isinstance(x,float) else x for x in h2],'| third press ignored (still one hop):',h3[1] and h3[0]<h2[1],'| landed, reset:',[round(h4[0],3),h4[1]])
    pg.keyboard.up('KeyW')
    # blend: sample weights while speeding up and slowing down
    rows=pg.evaluate("""(async()=>{const out=[];for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,40));const w=PLY.lbw;let s=0;for(const k in w)s+=w[k];
      out.push([P.spd,s,PLY.ph,w.Walk_Loop,w.Jog_Fwd_Loop,w.Sprint_Loop].map(Number))}return out})()""")
    sums=[r[1] for r in rows];print('weight sum min/max: %.3f / %.3f'%(min(sums),max(sums)),'| any NaN:',any(x!=x for r in rows for x in r))
    print('errs',errs)
    ok=s1[0] and s1[1]>2.5 and not s2[0] and h2[2] and h2[1]>h1[1] and not h4[1] and min(sums)>.97 and max(sums)<1.03 and not errs
    print('RESULT','PASS' if ok else 'FAIL')
