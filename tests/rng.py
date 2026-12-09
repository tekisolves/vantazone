from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':780,'height':360});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/v15.html');pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1;lvl=2");pg.evaluate("start()");pg.wait_for_timeout(2500)
    for i in range(5):
        pg.wait_for_timeout(2500);print(pg.evaluate("[RG.n,RG.log.length,!!RG.cur,RG.cur?Math.hypot(RG.cur.b.x-P.x,RG.cur.b.y-P.y).toFixed(1):'-']"))
    pg.screenshot(path='/home/claude/test15/range.png');print(errs)
    b.close()
