# real input path: a real mouse click on the canvas must fire (tracer visible / a shot counted)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1000,'height':520});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=90000);pg.wait_for_timeout(800)
    pg.evaluate("window.__shots=0;const t=VZN.scene.getMeshByName('tracer');t.onEnabledStateChangedObservable.add(v=>{if(v)window.__shots++})")
    pg.mouse.move(500,260);pg.mouse.down();pg.wait_for_timeout(900);pg.mouse.up();pg.wait_for_timeout(200)
    print('shots fired by a real click+hold:',pg.evaluate('window.__shots'),'fire flag after release:',pg.evaluate('VZN.scene.input.mfire'),'errors',errs)
    b.close()
