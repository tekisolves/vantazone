from playwright.sync_api import sync_playwright
import sys
pgname=sys.argv[1] if len(sys.argv)>1 else 'index.html'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1000,'height':560});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/'+pgname);pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1");pg.click('#deploy');pg.wait_for_timeout(2500)
    print('under crosshair:',pg.evaluate("document.elementFromPoint(500,280).id"),'locked:',pg.evaluate("LOCKED()"))
    # simulate: Esc -> pause, then RESUME but the browser refuses the lock (Chrome does this for ~1 s after Esc)
    pg.evaluate("document.exitPointerLock()");pg.wait_for_timeout(400);print('after Esc: [locked,paused]',pg.evaluate("[LOCKED(),paused]"))
    pg.evaluate("(()=>{const r=Element.prototype.requestPointerLock;Element.prototype.requestPointerLock=function(){return Promise.reject(new Error('cooldown'))};$('resume').click();Element.prototype.requestPointerLock=r})()")
    pg.wait_for_timeout(400);print('resumed, lock refused: [locked,paused,CLICK TO AIM shown]',pg.evaluate("[LOCKED(),paused,$('clk').style.display]"))
    pg.mouse.click(500,280);pg.wait_for_timeout(500);print('clicked the game -> locked again?',pg.evaluate("LOCKED()"))
    a=pg.evaluate("P.a");pg.mouse.move(600,280);pg.mouse.move(700,280);pg.wait_for_timeout(200);print('mouse look works:',pg.evaluate("P.a")!=a)
    print('errs',errs);b.close()
