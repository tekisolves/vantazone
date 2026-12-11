# real input path (0.3.2): single quick clicks must each fire one shot; holding must keep firing.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1000,'height':520});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=90000);pg.wait_for_timeout(800)
    pg.evaluate("window.__shots=0;VZN.scene.getMeshByName('tracer').onEnabledStateChangedObservable.add(v=>{if(v)window.__shots++})")
    for i in range(3):pg.mouse.click(500,260,delay=5);pg.wait_for_timeout(400)
    taps=pg.evaluate('window.__shots')
    pg.mouse.move(500,260);pg.mouse.down();pg.wait_for_timeout(1200);pg.mouse.up();pg.wait_for_timeout(200)
    held=pg.evaluate('window.__shots')-taps
    print('3 quick clicks ->',taps,'shots; 1.2 s hold ->',held,'shots; errors',errs)
    print('RESULT','PASS' if taps==3 and held>=2 and not errs else 'FAIL');b.close()
