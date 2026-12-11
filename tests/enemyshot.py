from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':720})
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok&&!!PLY',timeout=30000);pg.wait_for_timeout(800)
    pg.evaluate("PRO.tut=1;lvl=0;start()");pg.wait_for_timeout(4500)
    pg.evaluate("""(()=>{paused=0;if(typeof setTOD==='function')setTOD(.5);const b=bots.find(o=>o.ch);for(const o of bots)if(o!==b){o.x=2;o.y=2}
      b.x=P.x+Math.cos(P.a)*1.6;b.y=P.y+Math.sin(P.a)*1.6;b.face=b.yaw=P.a+Math.PI/2;b.cd=99;b.state='fight';window.B=b;P.pit=-.1})()""")
    for k in range(25):pg.evaluate("B.x=P.x+Math.cos(P.a)*1.6;B.y=P.y+Math.sin(P.a)*1.6;B.face=B.yaw=P.a+Math.PI/2;B.cd=99;B.mv=0");pg.wait_for_timeout(80)
    pg.screenshot(path='/home/claude/shots/enemy.png',clip={'x':340,'y':100,'width':600,'height':500})
