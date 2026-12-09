from playwright.sync_api import sync_playwright
G=open('ctl.py').read().split('G="""')[1].split('"""')[0]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':1280,'height':720});pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000);pg.evaluate(G)
    pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(1500);pg.evaluate("paused=0;for(const b of bots){b.x=1.5;b.y=1.5;b.cd=99}")
    def press(i):pg.evaluate(f"__gp.buttons[{i}].pressed=true");pg.wait_for_timeout(80);pg.evaluate(f"__gp.buttons[{i}].pressed=false");pg.wait_for_timeout(80)
    # radial deadzone: tiny drift ignored, diagonal kept diagonal
    pg.evaluate("__gp.axes=[.1,.1,0,0]");pg.wait_for_timeout(150);print('drift .1,.1 ->',pg.evaluate("[pad.x,pad.y]"))
    pg.evaluate("__gp.axes=[.5,.5,0,0]");pg.wait_for_timeout(150);print('diag .5,.5 ->',pg.evaluate("[pad.x.toFixed(2),pad.y.toFixed(2)]"))
    pg.evaluate("__gp.axes=[1,0,0,0]");pg.wait_for_timeout(150);print('full ->',pg.evaluate("pad.x.toFixed(2)"))
    pg.evaluate("__gp.axes=[0,0,0,0]")
    j=pg.evaluate("P.jumps|0");press(0);print('STANDARD ✕ jumps',pg.evaluate("P.jumps|0")>j)
    pg.evaluate("padL=1;ctlHelp()");pg.wait_for_timeout(900)
    j=pg.evaluate("P.jumps|0");press(4);print('BUMPER L1 jumps',pg.evaluate("P.jumps|0")>j,'hint',pg.evaluate("PBN('jump')+'/'+PBN('hack')"))
    for ps in [0,2,4]:
        pg.evaluate(f"psens={ps};__gp.axes=[0,0,.8,0]");pg.wait_for_timeout(400);a0=pg.evaluate("[P.a,performance.now()]");pg.wait_for_timeout(600);a1=pg.evaluate("[P.a,performance.now()]")
        print('psens',ps,'rad/s',round((a1[0]-a0[0])/(a1[1]-a0[1])*1000,2))
    print('errs',errs)
