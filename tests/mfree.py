from playwright.sync_api import sync_playwright
REFUSE="""Element.prototype.requestPointerLock=function(){setTimeout(()=>document.dispatchEvent(new Event('pointerlockerror')),0);return Promise.reject(new Error('refused'))}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1000,'height':560});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script(REFUSE)
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2500);pg.evaluate("PRO.tut=1;lvl=1")
    pg.click('#deploy');pg.wait_for_timeout(2500)
    print('after deploy: [MFREE, locked, CLICK TO AIM shown, paused]',pg.evaluate("[MFREE,LOCKED(),$('clk').style.display,paused]"))
    pg.evaluate("for(const b of bots){b.x=1.5;b.y=1.5;b.cd=99}")
    a=pg.evaluate("[P.a,P.pit]");pg.mouse.move(500,280);pg.mouse.move(600,250,steps=5);pg.wait_for_timeout(200)
    print('mouse move turns + pitches',[round(x-y,3) for x,y in zip(pg.evaluate("[P.a,P.pit]"),a)])
    s0=pg.evaluate("P.shots");pg.mouse.down();pg.wait_for_timeout(400);pg.mouse.up();print('left click fires',pg.evaluate("P.shots")-s0)
    pg.mouse.click(600,250,button='right');pg.wait_for_timeout(400);print('right click scope',pg.evaluate("P.az.toFixed(2)"));pg.mouse.click(600,250,button='right')
    a=pg.evaluate("P.a");pg.mouse.move(995,280);pg.wait_for_timeout(1000);print('rest at right edge keeps turning',round(pg.evaluate("P.a")-a,2))
    a=pg.evaluate("P.a");pg.mouse.move(5,280);pg.wait_for_timeout(1000);print('left edge',round(pg.evaluate("P.a")-a,2))
    pg.mouse.move(500,280);pg.keyboard.press('Escape');pg.wait_for_timeout(300);print('Esc pauses',pg.evaluate("paused"));pg.click('#resume');pg.wait_for_timeout(300);print('resume -> playing',pg.evaluate("!paused"))
    print('errs',errs);b.close()
