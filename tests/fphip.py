import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':720})
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok&&!!PLY',timeout=30000);pg.wait_for_timeout(800)
    pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(4500);pg.evaluate("paused=0;for(const b of bots){b.cd=99;b.x=2;b.y=2}")
    for i,h in enumerate(sys.argv[1:]):
        pg.evaluate(f"HIPO=[{h}]");pg.wait_for_timeout(600);pg.screenshot(path=f'/home/claude/shots/hip{i}.png',clip={'x':320,'y':240,'width':960,'height':480})
