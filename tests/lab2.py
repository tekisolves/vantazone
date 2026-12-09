from playwright.sync_api import sync_playwright
G="""(()=>{window.__gp={id:'Xbox Wireless Controller (STANDARD GAMEPAD)',connected:true,index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[window.__gp]})()"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1000,'height':560});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2500);pg.evaluate("PRO.tut=1;lvl=3;lab()");pg.click('#deploy');pg.wait_for_timeout(2600)
    pg.evaluate("for(const b of bots)b.cd=99;P.x=20.5;P.y=34.8;P.a=-1.57;snap()");pg.wait_for_timeout(300)
    print('laptop prompt',pg.inner_text('#hkp'))
    pg.keyboard.press('KeyF');pg.wait_for_timeout(400);print('F opens panel',pg.evaluate("[!!HK,paused,LOCKED()]"))
    pg.click('.tok');pg.keyboard.press('Enter');pg.wait_for_timeout(1500);print('click + Enter -> gate open',pg.evaluate("cell(20,33)===0"),'not paused',pg.evaluate("!paused"),'mouse recaptured',pg.evaluate("LOCKED()"))
    pg.evaluate("P.x=20.5;P.y=22.6;snap()");pg.wait_for_timeout(300);pg.evaluate("paused&&$('resume').click()");pg.wait_for_timeout(200);print('(harness) paused before F:',pg.evaluate("paused"));pg.keyboard.press('KeyF');pg.wait_for_timeout(200);pg.keyboard.press('Escape');pg.wait_for_timeout(300);print('Esc closes panel (no pause)',pg.evaluate("[!!HK,paused]"))
    # world runs at 20% while hacking
    pg.evaluate("paused&&$('resume').click()");pg.wait_for_timeout(300);pg.keyboard.press('KeyF');pg.wait_for_timeout(200);t0=pg.evaluate("time");pg.wait_for_timeout(1000);print('world speed while hacking',round(pg.evaluate("time")-t0,2),'s per real second (~0.2)');pg.keyboard.press('Escape')
    # controller
    pg.evaluate(G);pg.wait_for_timeout(200)
    def press(i):pg.evaluate(f"__gp.buttons[{i}].pressed=true");pg.wait_for_timeout(150);pg.evaluate(f"__gp.buttons[{i}].pressed=false");pg.wait_for_timeout(150)
    pg.evaluate("paused&&$('resume').click()");pg.wait_for_timeout(200);press(4);print('LB opens',pg.evaluate("!!HK"),'prompt',pg.inner_text('#hkp'))
    press(0);press(13);press(0);press(2);pg.wait_for_timeout(1500);print('A, down, A, X(run) -> lab door',pg.evaluate("cell(20,21)===0"),'alarm off chosen',pg.evaluate("LABS.alarmT<0"))
    print('errs',errs);b.close()
