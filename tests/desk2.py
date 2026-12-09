from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1000,'height':560});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1");pg.click('#deploy');pg.wait_for_timeout(2500)
    # lose the mouse WITHOUT pausing (what happens when RESUME's re-capture is refused by the browser)
    pg.evaluate("document.exitPointerLock()");pg.wait_for_timeout(300);pg.evaluate("$('pause').style.display='none';document.body.classList.remove('menu');paused=0")
    pg.wait_for_timeout(300);print('unlocked, playing; CLICK TO AIM shown:',pg.evaluate("[LOCKED(),paused,$('clk').style.display]"))
    pg.mouse.click(500,280);pg.wait_for_timeout(500);print('one click on the game -> mouse captured again:',pg.evaluate("LOCKED()"))
    a=pg.evaluate("P.a");pg.mouse.move(560,280);pg.mouse.move(640,280);pg.wait_for_timeout(200);print('mouse look turns view:',round(pg.evaluate("P.a")-a,3))
    pg.mouse.down(button='right');pg.wait_for_timeout(400);print('right click scope:',pg.evaluate("P.az.toFixed(2)"));pg.mouse.up(button='right')
    print('errs',errs);b.close()
