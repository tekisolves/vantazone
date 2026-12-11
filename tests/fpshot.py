from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':720});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok&&!!PLY',timeout=30000);pg.wait_for_timeout(800)
    pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(4500);pg.evaluate("paused=0;for(const b of bots){b.cd=99};if(typeof setTOD==='function')setTOD(.5)");pg.wait_for_timeout(1500)
    pg.wait_for_timeout(1500);pg.screenshot(path='/home/claude/shots/fp.png')
    pg.evaluate("held.a=1");pg.wait_for_timeout(800);pg.screenshot(path='/home/claude/shots/fp_ads.png')
    print('third',pg.evaluate("typeof third!=='undefined'?third:null"),'errs',errs)
