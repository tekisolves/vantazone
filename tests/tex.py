from playwright.sync_api import sync_playwright
import base64
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':780,'height':360});pg.goto('http://localhost:8765/v15.html');pg.wait_for_timeout(2500)
    d=pg.evaluate("WORLDM.uniforms.g.value.image.toDataURL()");open('/home/claude/test15/grime.png','wb').write(base64.b64decode(d.split(',')[1]))
    pg.evaluate("PRO.tut=1;lvl=1;ql=2;applyQ()");pg.click('#deploy');pg.wait_for_timeout(2000)
    pg.evaluate("P.x=20.5;P.y=31.5;P.a=-1.57;P.pit=-.25;snap();for(const b of bots)b.cd=99");pg.wait_for_timeout(600);pg.screenshot(path='/home/claude/test15/floor.png')
    b.close()
