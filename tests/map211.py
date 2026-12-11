# 2.11 hand-made map: start a match, stand at a few spots, screenshot; no errors allowed. -> /home/claude/shots/m211_*.png
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':640});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok&&!!PLY',timeout=40000);pg.wait_for_timeout(800)
    pg.evaluate("PRO.tut=1;lvl=2;start()");pg.wait_for_timeout(3500)
    for n,x,y,a,pit in [('spawn',20.5,3.5,1.5708,.04),('bus',18,11.5,-1.2,.02),('yard',5,6.5,1.5708,.05),('gate',17.5,12.5,.9,.05),('town',27.5,6.5,1.5708,.06),('plaza',16.5,17.5,.75,.08)]:
        pg.evaluate(f"paused=0;P.x=P.px={x};P.y=P.py={y};P.a=P.pa={a};P.pit=P.pp={pit};for(const o of bots)o.x=o.y=2");pg.wait_for_timeout(900)
        pg.screenshot(path=f'/home/claude/shots/m211_{n}.png')
    print('errors',errs);b.close()
