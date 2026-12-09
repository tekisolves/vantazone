from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True);pg=ctx.new_page()
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000);pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(2500)
    pg.evaluate("paused=0;NAR.t=0;NAR.last={};nar('climb')");pg.wait_for_timeout(500);pg.screenshot(path='hud18_final.png')
