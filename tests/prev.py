from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':640});pg.goto('http://localhost:8765/v15.html');pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1;lvl=1;ql=2;applyQ();QS[2].lo=1;QS[2].hi=1;pr=1;R.setPixelRatio(1);size()");pg.evaluate("start()");pg.wait_for_timeout(2500)
    for n,(x,y,a,pt) in {'p1':(21.5,24.5,-1.75,.02),'p2':(26.5,16.2,-.9,.05),'p3':(10.5,17.6,-1.9,.12)}.items():
        pg.evaluate(f"""(()=>{{P.x={x};P.y={y};P.a={a};P.pit={pt};snap();pr=1;R.setPixelRatio(1);size();
          const bs=bots.filter(b=>b.hp>0);for(let i=0;i<2&&i<bs.length;i++){{const b=bs[i];b.x=P.x+Math.cos(P.a+.25-.5*i)*(5+i*2);b.y=P.y+Math.sin(P.a+.25-.5*i)*(5+i*2);if(cell(b.x,b.y)){{b.x=P.x+Math.cos(P.a)*3;b.y=P.y+Math.sin(P.a)*3}}b.cd=99;b.px=b.x;b.py=b.y}}}})()""")
        pg.wait_for_timeout(900);pg.screenshot(path=f'/home/claude/test15/{n}.png')
    b.close()
